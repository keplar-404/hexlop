"""The one place that knows the ground: terrain height, lanes, plots. Every module imports this, so nothing floats."""
from functools import lru_cache
from lib.core import *


def wave(x, y, size, seed):
    g = rng(('ridge', seed)).random((64, 64)); x, y = x/size, y/size; i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); at = lambda a, b: g[a % 64, b % 64]
    return (at(i, j)*(1-u) + at(i+1, j)*u)*(1-v) + (at(i, j+1)*(1-u) + at(i+1, j+1)*u)*v


def fb(x, y, size, seed, octaves=4, fall=.5):
    """layered soft noise, about -1..1"""
    z, a, n = 0.*x, 1., 0.
    for k in range(octaves): z = z + a*(2*wave(x, y, size/2**k, (seed, k)) - 1); n += a; a *= fall
    return z/n*1.6


def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)


# lanes: (half width, points)
MAIN = [(-10, -120), (-8, -60), (-4, -25), (6, 8), (10, 40), (4, 72), (-2, 100), (-14, 135), (-34, 175), (-50, 225), (-58, 290), (-74, 380), (-60, 470)]
LANES = [(2.6, MAIN),
         (1.7, [(6, 8), (30, 16), (58, 12), (84, 24), (112, 48)]),
         (1.7, [(5, 70), (34, 80), (60, 96), (80, 124), (92, 160), (104, 200)]),
         (1.7, [(10, 40), (-18, 46), (-46, 40), (-72, 52), (-100, 78)]),
         (1.6, [(-14, 135), (14, 146), (40, 168), (58, 205)]),
         (1.5, [(-46, 40), (-58, 84), (-76, 120), (-90, 165)])]
SQUARE = (19, 98, 15.)                        # the church square: centre and radius
CHURCH = (27, 104, 10.0, -62.)                # x, y, half length, yaw


def lane_points(i):
    """Catmull-Rom through the points, about every metre"""
    w, P = LANES[i]; P = np.array(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for k in range(1, len(Q)-2):
        a, b, c, d = Q[k-1:k+3]; n = max(int(np.linalg.norm(c-b)/1.0), 2); t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(.5*(2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3))
    return np.vstack(out + [P[-1:]])


_L = [(LANES[i][0], lane_points(i)) for i in range(len(LANES))]


PATHS = []                                    # narrow trodden paths from every door to the lane, added by assets/terrain.py


def lane_dist(x, y):
    """distance to the edge of the nearest lane (negative inside)"""
    x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float)); best = np.full(x.shape, 1e3)
    near = (np.abs(x) < 170) & (y > -140) & (y < 500)
    if near.any():
        X, Y = x[near], y[near]; b = best[near]
        for w, P in _L + PATHS:
            for s in range(0, len(P), 60):                       # bounding boxes keep this fast
                q = P[s:s+61]; m = (X > q[:, 0].min()-30) & (X < q[:, 0].max()+30) & (Y > q[:, 1].min()-30) & (Y < q[:, 1].max()+30)
                if not m.any(): continue
                I = np.flatnonzero(m)
                for c in range(0, len(I), 40000):
                    J = I[c:c+40000]; d = np.sqrt((X[J][:, None]-q[None, :, 0])**2 + (Y[J][:, None]-q[None, :, 1])**2).min(1) - w; b[J] = np.minimum(b[J], d)
        b = np.minimum(b, np.hypot(X-SQUARE[0], Y-SQUARE[1]) - SQUARE[2]); best[near] = b
    return best


def base(x, y):
    """the land without lanes: a valley that climbs away from the camera, steeper on the left"""
    x, y = np.asarray(x, float), np.asarray(y, float)
    xc = -10 - 45*ss(150, 420, y) - 120*ss(420, 1200, y)
    floor = .055*np.clip(y+30, 0, 900) + 5*ss(120, 320, y)
    l = np.clip(xc - x - 62 + 8*fb(y, 0*y, 90, 'e1', 2), 0, None); r = np.clip(x - xc - 92 + 9*fb(y, 0*y, 110, 'e2', 2), 0, None)
    side = .30*l*l/(l+70) + .23*l*ss(20, 320, l) + .26*r*r/(r+110) + .20*r*ss(40, 420, r)
    rough = side/(side+30)*(22*fb(x, y, 260, 'a', 4) + 7*fb(x, y, 50, 'b', 4))
    return floor + side + rough + .9*fb(x, y, 60, 'c', 3) + .10*fb(x, y, 7, 'd', 3)


def far(x, y):
    """the big mountains, added beyond the village valley"""
    z, size, tall = 0.*x, 1500., 760.
    for k in range(9): z = z + tall*(1 - np.abs(2*wave(x+340, y+210, size, k+20) - 1))**1.7; size, tall = size/2, tall*.45
    rise = ss(420, 2700, np.hypot(x*1.0, y-100))
    notch = 1 - .62*np.exp(-((x + 260 + .10*y)/(260 + .10*np.clip(y, 0, None)))**2)*ss(0, 400, y)      # the valley stays open
    return z*rise*notch*.52


def height(x, y, lanes=True):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); s = x.shape; x, y = x.ravel(), y.ravel(); z = base(x, y) + far(x, y)
    if lanes:
        d = lane_dist(x, y); bank = np.exp(-((d-.9)/.75)**2)*(.42 + .35*fb(x, y, 5, 'bank', 3)) * (np.hypot(x-SQUARE[0], y-SQUARE[1]) > 5)
        z = z + np.where(d < 60, bank - .40*(1-ss(-.1, .7, d)), 0)
    return z.reshape(s)


def H(x, y):
    """ground height at one point: what every module calls before it puts something down"""
    return float(height(np.array([x], float), np.array([y], float), False)[0])


# ---------------------------------------------------------------- plots: x, y, yaw of the ridge, design
HEROES = [(-32, -17, 50, 7), (33, -13, 64, 1), (-21, 8, 8, 2), (28, 33, 14, 3), (-9, 36, 72, 4), (30, 60, -18, 5), (-19, 64, 12, 6), (55, 5, 62, 8), (-47, 18, -18, 8), (-19, 101, 84, 10), (54, 47, 20, 0), (-44, 60, 60, 3), (44, 122, 20, 14),
          (-64, -4, 30, 11), (72, -10, -30, 12), (88, 92, 10, 11), (118, 150, 35, 12), (78, 196, -20, 11), (52, 236, 60, 12), (22, 196, 10, 13), (62, -24, 50, 12), (14, 22, 60, 13), (-30, 38, 10, 13), (46, 27, -10, 13), (70, 66, 30, 13), (-62, 66, 0, 12), (110, 108, -15, 13), (8, 246, 30, 11), (-6, 290, 10, 12), (36, 278, -30, 13)]


@lru_cache(maxsize=None)
def plots():
    """[(x, y, z, yaw, design)]: hand placed heroes first, then houses that line the lanes and face them"""
    r = rng('plots 4'); out = []; taken = [(CHURCH[0], CHURCH[1], 17.)]
    for x, y, yaw, d in HEROES: out.append((x, y, yaw, d)); taken.append((x, y, {10: 12., 14: 11.5, 11: 8.5, 12: 6.5, 13: 4.5}.get(d, 9.)))
    for i, (w, P) in enumerate(_L):
        k = 4
        while k < len(P)-3:
            t = P[min(k+2, len(P)-1)] - P[k-2]; t = t/np.linalg.norm(t); n = np.array([-t[1], t[0]])
            for sd in (-1, 1):
                row = r.choice([1, 1, 1, 2, 2]); off = w + r.uniform(8.0, 11.5) + (row-1)*r.uniform(17, 22); x, y = P[k] + n*sd*off
                if y < 20 or y > 330 or r.random() > (.95 if y < 220 else .62): continue
                if lane_dist(x, y)[0] < 6.6 or any((x-a)**2 + (y-b)**2 < (8.6+c)**2 for a, b, c in taken): continue
                slope = abs(H(x+6, y)-H(x-6, y)) + abs(H(x, y+6)-H(x, y-6))
                if slope > 8: continue
                yaw = math.degrees(math.atan2(t[1], t[0])) + r.choice([0, 90], p=[.45, .55] if y < 125 else [.74, .26]) + r.normal(0, 7); out.append((float(x), float(y), yaw, int(r.choice([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 12], p=[.089]*10+[.04, .07])))); taken.append((x, y, r.uniform(7.0, 9.0)))
            k += int(r.integers(5, 9))
    res = []
    for x, y, yaw, d in out:
        a = math.radians(yaw); c, s = math.cos(a), math.sin(a); U, W = {13: (2.4, 1.8), 12: (4.2, 3.), 10: (9, 6), 14: (8, 5.5)}.get(d, (6, 4.5)); q = [H(x+c*u-s*v, y+s*u+c*v) for u in (-U, 0, U) for v in (-W, 0, W)]; z = min(q) if d < 12 or d == 14 else sum(q)/len(q); res.append((x, y, z-.05, yaw, d))
    return res


def wood(x, y):
    """how much forest stands here, 0..1"""
    x, y = np.asarray(x, float), np.asarray(y, float); xc = -10 - 45*ss(150, 420, y) - 120*ss(420, 1200, y); z = base(x, y) + far(x, y)
    side = np.maximum(ss(-70, -112, x-xc + 14*fb(x, y, 60, 'w1', 2)), ss(112, 165, x-xc + 18*fb(x, y, 70, 'w2', 2)))
    side = np.maximum(side, ss(330, 420, y)*ss(30, 60, np.abs(x-xc) + 26*fb(x, y, 80, 'w5', 3))); side = np.maximum(side, ss(540, 700, y + 120*fb(x, y, 150, 'w6', 3))*.9)
    return side*ss(-.75, -.10, fb(x, y, 190, 'w3', 3) + .15)*(1-ss(330, 470, z + 60*fb(x, y, 300, 'w4', 3)))
