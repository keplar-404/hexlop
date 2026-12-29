"""Crowd, birds and drifting paper.

build()                 everything in collection('people'): crowd(), birds(), paper()
crowd(coll, seed, n)    about 1000 pedestrians: n scales the walker count (1.0). Simulated (steering + avoidance on the real street plan), one point cloud
birds(coll, seed)       two flocks gliding / flapping through the canyon
paper(coll, seed)       a dozen bits of paper and leaves tumbling near the street
person(v, pose, i)      mesh of variant v (0..15); pose 'walk' (i = 0..19 phase), 'idle', 'alt' (i = 0..2 sway), 'sit' (i = 0..1)

How it moves: a baked table (one row per copy and frame 0..241: position, heading, mesh index) is read by a geometry-nodes point cloud.
Position and heading interpolate on sub-frames (clean motion blur), the mesh index is constant over the shutter (round(frame)).
The walk phase comes from distance travelled / stride, so feet do not slide. Colours are per-copy instance attributes.
PEOPLE_BLUR=1 ./preview.sh people ... turns motion blur on for the preview.
PEOPLE_SHEET=1|2|3 ./preview.sh people ...  lays out a contact sheet (walkers | idles and sitters | birds) instead of the street."""
import os, types
from functools import lru_cache
from lib.core import *

NW, NI, FR = 20, 3, 242                 # walk phases, idle sway steps, frames 0..241
TAU = 2 * math.pi
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ================================================================= lofting
def loft(b, rings, mat, rnd=None, caps=(True, True), smooth=True):
    """rings [nr, ns, 3], counter-clockwise seen from the direction of travel -> closed skin with metre UVs."""
    Q = np.asarray(rings, float); nr, ns = Q.shape[:2]; rnd = b.r.random() if rnd is None else rnd
    i = np.arange(ns); j = (i + 1) % ns; F = np.concatenate([np.stack([i + k * ns, j + k * ns, j + (k + 1) * ns, i + (k + 1) * ns], 1) for k in range(nr - 1)])
    per = np.linalg.norm(np.roll(Q, -1, 1) - Q, axis=2).sum(1).mean() / ns; v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1))]
    uv = np.concatenate([np.stack([np.stack([i * per, (i + 1) * per, (i + 1) * per, i * per], 1), np.tile([v[k], v[k], v[k + 1], v[k + 1]], (ns, 1))], -1) for k in range(nr - 1)])
    V = Q.reshape(-1, 3); b.add(V, F, mat, uv, rnd, smooth)
    if caps[0]: b.add(Q[0], i[::-1][None], mat, None, rnd)
    if caps[1]: b.add(Q[-1], i[None], mat, None, rnd)


def limb(b, P, ru, rw, ns, mat, side=(1, 0, 0), rnd=None, caps=(True, True), fold=0.0, seed=0.0):
    """Tube through centres P with radii ru (along `side`) and rw (across); fold = cloth wrinkle amplitude."""
    P = np.asarray(P, float); n = len(P); ru, rw = np.broadcast_to(ru, n).astype(float), np.broadcast_to(rw, n).astype(float)
    t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12; s = np.asarray(side, float)
    u = s - t * (t @ s)[:, None]; u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; w = np.cross(t, u); a = np.arange(ns) * TAU / ns
    k = np.ones((n, ns))
    if fold: q = np.arange(n)[:, None]; k = 1 + fold * (np.sin(q * 2.3 + 2 * a[None] + seed) * .6 + np.sin(q * 3.9 - a[None] * 3 + seed * 2.1) * .5)
    loft(b, P[:, None] + (ru[:, None] * np.cos(a)[None] * k)[..., None] * u[:, None] + (rw[:, None] * np.sin(a)[None] * k)[..., None] * w[:, None], mat, rnd, caps)


def ball(b, c, r, mat, ns=12, nr=7, m=None, rnd=None):
    th = np.linspace(.05, np.pi - .05, nr); a = np.arange(ns) * TAU / ns; r = np.broadcast_to(r, 3)
    Q = np.stack([np.outer(np.sin(th), np.cos(a)) * r[0], np.outer(np.sin(th), np.sin(a)) * r[1], -np.outer(np.cos(th), np.ones(ns)) * r[2]], -1)
    loft(b, (Q if m is None else Q @ np.asarray(m)[:3, :3].T) + np.asarray(c, float), mat, rnd)


def soft(b, lo, hi, mat, m=None, r=.3, n=4.0, ns=16, rnd=None):
    """Pillow-like box (bags, packs): superellipse plan, rounded top and bottom."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); c, h = (lo + hi) / 2, (hi - lo) / 2; a = np.arange(ns) * TAU / ns
    f = lambda x: np.sign(x) * np.abs(x) ** (2 / n); t = np.array([-1, -.93, -.6, 0, .6, .93, 1]); s = np.array([1 - r, 1 - r * .35, 1, 1.02, 1, 1 - r * .35, 1 - r])
    Q = np.stack([np.outer(s, f(np.cos(a))) * h[0], np.outer(s, f(np.sin(a))) * h[1], np.repeat((t * h[2])[:, None], ns, 1)], -1) + c
    loft(b, Q if m is None else (Q.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]).reshape(Q.shape), mat, rnd)


def pt(m, *p): return (np.asarray(m) @ np.array([*p, 1.0]))[:3]
def bez(P0, P1, P2, n, k=.30):
    """P0 -> P1 -> P2 with a rounded joint, n samples at even spacing."""
    P0, P1, P2 = (np.asarray(p, float) for p in (P0, P1, P2)); a, c = P1 + (P0 - P1) * k, P1 + (P2 - P1) * k; t = np.linspace(0, 1, 7)[:, None]
    Q = np.vstack([P0[None], (1 - t) ** 2 * a + 2 * t * (1 - t) * P1 + t * t * c, P2[None]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, Q[:, i]) for i in range(3)], 1)


# ================================================================= skeleton (body modelled 1.75 m tall, facing +Y, +X = right hand; scaled at the end)
HZ, HW, THIGH, SHANK, ANK = .925, .088, .425, .425, .080
STRIDE = 1.42                            # metres per full cycle (two steps) at 1.75 m height


def _foot(ph):
    """(ankle xyz without x, pitch deg [+ heel up], toe bend deg) of one foot at cycle phase ph, root at y=0."""
    S_, duty, ball_, heel = STRIDE, .60, .135, -.060
    def stance(p):
        y = S_ * (duty / 2 - p) - .03
        if p < .09: q = -20 * (1 - p / .09) ** 1.4; a = math.radians(q); h = .0 - heel; return np.array([y + heel + h * math.cos(a) + ANK * math.sin(a) * 1, ANK * math.cos(a) - h * math.sin(a)]), q, 0
        q = 60 * float(ss(.30, .66, p)) / float(ss(.30, .66, .60)) * 1.0; a = math.radians(q); return np.array([y + ball_ - ball_ * math.cos(a) + ANK * math.sin(a), ANK * math.cos(a) + ball_ * math.sin(a)]), q, min(q, 45)
    ph %= 1
    if ph <= duty: return stance(ph)
    u = (ph - duty) / (1 - duty); (A, qa, _), (B, qb, _) = stance(duty), stance(0); w = float(ss(0, 1, u)) * .6 + u * .4
    return A + (B - A) * np.array([w, u ** .8]) + np.array([0, .045 * math.sin(math.pi * u) - .02 * math.sin(math.pi * min(1, u * 2)) ]), qa + (qb - qa) * float(ss(0, .85, u)), 45 * (1 - float(ss(0, .3, u)))


def _ik(H, A, pole):
    d = A - H; L = np.linalg.norm(d); m = THIGH + SHANK - .004
    if L > m: A = H + d / L * m; L = m
    d = (A - H) / L; x = (L * L + THIGH ** 2 - SHANK ** 2) / (2 * L); p = pole - d * (pole @ d); p /= np.linalg.norm(p)
    return H + d * x + p * math.sqrt(max(THIGH ** 2 - x * x, 0)), A


class Pose: pass


def pose(kind, i, V):
    """Joint frames for one frame of a cycle."""
    p = Pose(); p.kind = kind; w = V.get('arms', {}); sw = V.get('sway', 1.0)
    if kind == 'walk':
        ph = i / NW; c, s = math.cos(TAU * ph), math.sin(TAU * ph)               # left heel strikes at 0: left foot forward
        feet = [_foot(ph), _foot(ph + .5)]; p.x = (-.062, .062); bob = -.022 * math.cos(2 * TAU * (ph - .02)) - .004
        yaw, roll, lat = -6.0 * c, 3.5 * math.sin(TAU * ph) * sw, -.018 * math.sin(TAU * ph) * sw; lean = V.get('lean', 3.0); chest = 9.0 * c
        arm = V.get('swing', 25); arms = [(-arm * c - 3, 7, 22 + 14 * max(0, -c), 12), (arm * c - 3, 7, 22 + 14 * max(0, c), 12)]; head = (2.0 * s, -4)
        hz = HZ + bob - .012
        for (A, q, _), x in zip(feet, p.x): hz = min(hz, A[1] + math.sqrt(max((THIGH + SHANK - .006) ** 2 - A[0] ** 2, .1)) + .03)
    elif kind == 'sit':
        feet = [(np.array([.40 + .06 * i, ANK]), 0, 0), (np.array([.44 - .12 * i, ANK]), 0, 0)]; p.x = (-.11, .11); yaw, roll, lat, lean, chest, hz = 0, 0, 0, (6, 14)[i], 0, .45 + .115
        arms = [(38, 8, 48, 30), (42, 8, 46 + 40 * i, 30)]; head = (14 - 28 * i, -12 - 14 * i)
    else:
        k = math.sin((i / (NI - 1) - .5) * math.pi); alt = kind == 'alt'; feet = [(np.array([.03, ANK]), 0, 0), (np.array([-.05, ANK]), 0, 0)]; p.x = (-.105, .12)
        yaw, roll, lat, lean, chest, hz = 2 * k, 2.5 + 1.5 * k, .018 + .012 * k, 1.0, 3 * k, HZ - .012; head = (9 * k, -5); arms = [(2 + 2 * k, 8, 16, 14), (4 - 2 * k, 8, 18, 14)]
        w = {**w, **V.get('alt_arms' if alt else 'idle_arms', {})}
        if w.get('gesture'): arms = [arms[0], (24 + 12 * k, 12, 82 + 22 * k, 10 - 25 * k)]
        if w.get('crossed'): arms = [(24, 4, 92, 62), (20, 4, 96, 66)]
        if w.get('pockets'): arms = [(-14, 16, 34, 22), (-14, 16, 34, 22)]
        if w.get('phone'): arms[1] = (30, 4, 108, 26); head = (3 * k, -24)
    hold = w.get('L'), w.get('R')
    for s_, h in enumerate(hold):
        if h is not None and not (kind == 'sit') and not (kind == 'alt' and w.get('phone') and s_ == 1): arms[s_] = tuple(h) if len(h) == 4 else (arms[s_][0] * h[0], *h[1:])
    if w.get('nod'): head = (head[0], w['nod'])
    cy = {'sit': -.02}.get(kind, 0.0)
    p.Mp = T(lat, cy, hz) @ R(yaw) @ R(roll, 'y') @ T(0, 0, -HZ)
    p.Mc = T(lat * .55, cy, hz - HZ) @ T(0, 0, 1.0) @ R(chest) @ R(-lean, 'x') @ R(-roll * .5, 'y') @ T(0, 0, -1.0)
    nk = pt(p.Mc, 0, -.018, 1.49); p.Mh = T(*nk) @ R(head[0] + V.get('look', 0)) @ R(head[1] + V.get('chin', 0), 'x') @ T(0, .018, -1.49)
    p.legs = []
    for x, (A, q, tb), sd in zip(p.x, feet, (-1, 1)):
        H = pt(p.Mp, sd * HW, 0, HZ); pole = np.array([sd * .10, 1.0, 1.4 if kind == 'sit' else .12]); K, A3 = _ik(H, np.array([x, A[0] + (cy if kind == 'sit' else 0), A[1]]), pole); p.legs.append((H, K, A3, q, tb, sd))
    p.arms = []; shw, shz = V['shw'], 1.405
    for sd, (a, ab, fl, inr) in zip((-1, 1), arms):
        M = p.Mc @ T(sd * shw, -.012, shz) @ R(-sd * ab, 'y') @ R(a, 'x'); E = pt(M, 0, 0, -.285); M2 = M @ R(sd * inr) ; M2 = T(*E) @ np.block([[M2[:3, :3], np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]]) @ R(fl, 'x')
        p.arms.append((pt(M, 0, 0, 0), E, pt(M2, 0, 0, -.245), M2, sd))
    return p


# ================================================================= body surfaces (rest pose)
Z_ = np.array([.780, .83, .90, .97, 1.05, 1.13, 1.22, 1.30, 1.37, 1.415, 1.445, 1.470, 1.495, 1.56])
def profile(V):
    f = V['f']                           # 1 = woman, 0 = man
    rx = np.array([.110, .165, .176, .165, .150, .156, .170, .184, .188, .176, .140, .092, .062, .056]); rf = np.array([.085, .112, .118, .112, .104, .108, .116, .122, .108, .092, .076, .062, .054, .052]); rb = np.array([.090, .120, .132, .112, .096, .098, .108, .114, .106, .092, .076, .062, .054, .052])
    if f: rx = rx * np.array([1.02, 1.06, 1.07, 1.0, .88, .88, .90, .90, .90, .90, .92, .9, .86, .84]); rf = rf * np.array([1, 1, 1, .95, .90, .93, 1.07, 1.14, 1.05, .96, .92, .9, .86, .84]); rb = rb * np.array([1.03, 1.08, 1.08, 1, .92, .9, .88, .88, .9, .92, .92, .9, .86, .84])
    g = V.get('girth', 1.0); gg = 1 + (g - 1) * np.array([.8, .9, 1, 1.2, 1.4, 1.4, 1.2, .9, .7, .5, .3, .2, .2, .2]); return rx * gg, rf * gg, rb * gg
CY = np.array([0, 0, -.006, -.004, 0, .002, .004, .004, 0, -.008, -.014, -.018, -.018, -.010])


def skin(p, Q):
    w = ss(.96, 1.16, Q[..., 2])[..., None]; return (Q @ p.Mp[:3, :3].T + p.Mp[:3, 3]) * (1 - w) + (Q @ p.Mc[:3, :3].T + p.Mc[:3, 3]) * w


def torso_ring(V, z, off, ns, a=None):
    a = np.arange(ns) * TAU / ns if a is None else a; rx, rf, rb = (np.interp(z, Z_, q) for q in profile(V)); cy = np.interp(z, Z_, CY)
    c, s = np.cos(a), np.sin(a); e = .86; sx = np.sign(c) * np.abs(c) ** e; sy = np.sign(s) * np.abs(s) ** e
    z, rx, rf, rb, cy = (np.asarray(q, float)[..., None] for q in (z, rx, rf, rb, cy)); off = np.asarray(off, float); off = off[..., None] if off.ndim == 1 else off
    return np.stack([(rx + off) * sx, cy + np.where(s > 0, rf + off, rb + off) * sy, np.broadcast_to(z, np.broadcast_shapes(z.shape, c.shape))], -1)


def torso(b, p, V, mat, hem, top, off, puff=0, ns=20, fold=.004, seed=0.0, rnd=None):
    n = 26 if puff else 15; z = np.linspace(hem, top, n); a = np.arange(ns) * TAU / ns
    o = np.full(n, off) - off * .75 * ss(top - .07, top, z) + .014 * ss(1.06, .92, z); d = o[:, None] + fold * (np.sin(3 * a + z[:, None] * 17 + seed) + .8 * np.sin(5 * a - z[:, None] * 31 + seed * 3)) * (1 - ss(1.36, 1.44, z))[:, None]
    if puff: d = d + puff * (np.abs(np.sin(np.pi * (z - hem) / .078)) ** .6 - .6)[:, None] * (1 - ss(1.42, 1.46, z))[:, None]
    loft(b, np.concatenate([skin(p, torso_ring(V, z[:1], d[:1] - .012, ns)), skin(p, torso_ring(V, z, d, ns))]), mat, rnd)


def skirt(b, p, V, mat, ztop, hem, off, flare, ns=22, fold=.012, kf=9, seed=0.0, rnd=None):
    """Coat tails / skirts: each ring is the soft hull of the two legs at that height, so cloth is pushed by the stride."""
    n = 12; t = np.linspace(0, 1, n); z0 = ztop + (hem - ztop) * t; a = np.arange(ns) * TAU / ns; nx, ny = np.cos(a), np.sin(a); out = []
    for z, u in zip(z0, t):
        base = skin(p, torso_ring(V, np.array([max(z, .84)]), off - .010 * (1 - float(ss(.10, .30, u))), ns))[0]; base[:, 2] += min(0, z - .84); h = []
        for H, K, A, *_ in p.legs:
            zz = base[:, 2].mean(); (P, Q) = (H, K) if zz > K[2] else (K, A); k = np.clip((P[2] - zz) / max(P[2] - Q[2], 1e-3), 0, 1); c = P + (Q - P) * k; r = np.interp(u, [0, .5, 1], [.112, .104, .082]) + off; h.append((c[0] + nx * r, c[1] + ny * r, nx * c[0] + ny * c[1]))
        pick = h[0][2] >= h[1][2]; hull = np.stack([np.where(pick, h[0][0], h[1][0]), np.where(pick, h[0][1], h[1][1]), base[:, 2]], 1)
        for _ in range(2): hull = (np.roll(hull, 1, 0) + 2 * hull + np.roll(hull, -1, 0)) / 4
        w = float(ss(.05, .55, u)); q = base * (1 - w) + hull * w; q[:, 2] = base[:, 2]
        f = flare * u ** 1.2 + fold * u * (np.sin(kf * a + seed + 1.2 * u) + .6 * np.sin((kf - 4) * a + seed * 2 - 2 * u)); out.append(q + np.stack([nx * f, ny * f, 0 * f], 1))
    out = np.array(out); lo = out[-1].copy(); m = lo.mean(0); lo = m + (lo - m) * .90; lo[:, 2] += .03; loft(b, np.concatenate([out, lo[None]])[::-1], mat, rnd, (True, False))


SK = [(1.508, .022, .070, .020), (1.522, .040, .084, -.010), (1.545, .056, .090, -.030), (1.575, .066, .0945, -.062), (1.605, .0715, .0955, -.084), (1.635, .0745, .0945, -.094), (1.665, .076, .0930, -.097), (1.695, .0735, .0875, -.092), (1.720, .064, .073, -.077), (1.740, .046, .050, -.054), (1.752, .020, .020, -.024)]
def skull(grow=0.0, ns=14, zs=None):
    S_ = np.array(SK); z = S_[:, 0] if zs is None else np.asarray(zs, float); a = np.arange(ns) * TAU / ns; rx, yf, yb = (np.interp(z, S_[:, 0], S_[:, i])[:, None] for i in (1, 2, 3)); c, s = np.cos(a), np.sin(a)
    cy = np.where(z[:, None] < 1.56, yf * .45, .0); y = np.where(s > 0, cy + (yf - cy + grow) * s, cy + (cy - yb + grow) * s); return np.stack([(rx + grow) * c, y, np.broadcast_to(z[:, None], y.shape)], -1), a


def X(m, Q): return np.asarray(Q) @ m[:3, :3].T + m[:3, 3]


def head(b, p, V):
    hs = V.get('head', 1.0); M = p.Mh @ T(0, .01, 1.50) @ S(hs) @ T(0, 0, -1.50); neck = [pt(p.Mc, 0, -.022, 1.43), pt(p.Mc, 0, -.016, 1.49), pt(M, 0, -.004, 1.545), pt(M, 0, .004, 1.575)]
    limb(b, neck, [.060, .052, .050, .048], [.060, .053, .054, .052], 12, 'ppl_skin', rnd=.5); Q, a = skull(); loft(b, X(M, Q), 'ppl_skin', .5)
    b.add(X(M, [(-.013, .088, 1.588), (.013, .088, 1.588), (0, .116, 1.592), (0, .090, 1.640)]), [(0, 1, 2), (1, 3, 2), (3, 0, 2)], 'ppl_skin', None, .5, True)
    for s in (-1, 1): ball(b, pt(M, s * .076, -.006, 1.612), (.010, .020, .031), 'ppl_skin', 7, 5, M, .5)
    b.add(X(M, [(-.026, .0945, 1.555), (.026, .0945, 1.555), (.024, .0955, 1.564), (-.024, .0955, 1.564)]), [0, 1, 2, 3], 'ppl_red' if V['f'] else 'ppl_leather', None, .5)
    st = V.get('hair', 'short'); hat = V.get('hat')
    if st != 'bald':
        zs = np.linspace(1.545, 1.748, 9); th = {'short': .011, 'crop': .006, 'afro': .050, 'curly': .030}.get(st, .019); Q, a = skull(0, 16, zs); s_ = np.sin(a)[None]; z = zs[:, None]
        line = np.where(s_ > 0, np.interp(np.abs(s_), [0, .35, .8, 1], [1.60, 1.645, 1.69, 1.695]), np.interp(-s_, [0, .5, 1], [1.60, 1.56, 1.535])) if th < .04 else np.where(s_ > 0, np.interp(s_, [0, .4, 1], [1.60, 1.65, 1.695]), 1.55)
        cov = ss(-.012, .010, z - line); lump = 1 + (.35 if st in ('afro', 'curly') else .22) * np.sin(a[None] * 5 + z * 60) * np.sin(z * 90 + a[None] * 3); g = np.where(cov > 0, -.010 + cov * (.010 + th * lump), -.010)
        n = np.stack([np.cos(a)[None] * np.ones_like(g), np.sin(a)[None] * np.ones_like(g), ss(1.68, 1.75, z) * np.ones_like(g)], -1); loft(b, X(M, Q + n * g[..., None]), 'ppl_hair', .5)
        ball(b, pt(M, 0, -.006, 1.732), (.052 + th, .062 + th, .016 + th * .75), 'ppl_hair', 12, 6, M, .5)
    if st in ('long', 'bob'):
        e = 1.30 if st == 'long' else 1.50; P = [pt(M, 0, -.045, 1.70), pt(M, 0, -.070, 1.62), pt(M, 0, -.072, 1.54)] + ([pt(p.Mc, 0, -.098, 1.44), pt(p.Mc, 0, -.142, 1.36), pt(p.Mc, 0, -.142, e)] if st == 'long' else [pt(M, 0, -.060, e)]); n = len(P)
        limb(b, P, np.interp(np.linspace(0, 1, n), [0, .3, .7, 1], [.060, .088, .096, .060]), np.interp(np.linspace(0, 1, n), [0, .4, 1], [.04, .048, .018]), 14, 'ppl_hair', rnd=.5, fold=.06, seed=1)
        for s in (-1, 1): limb(b, [pt(M, s * .070, -.005, 1.69), pt(M, s * .086, .006, 1.62), pt(M, s * .084, .012, 1.55)] + ([pt(p.Mc, s * .085, .050, 1.43), pt(p.Mc, s * .080, .100, 1.36)] if st == 'long' else [pt(M, s * .070, .016, 1.505)]), [.020, .026, .026, .030, .014][:5 if st == 'long' else 4], .034, 8, 'ppl_hair', rnd=.5, fold=.08)
    if st == 'bun': ball(b, pt(M, 0, -.095, 1.735), (.040, .038, .036), 'ppl_hair', 10, 6, M, .5)
    if st == 'pony': k = 1.0 if p.kind != 'walk' else .0; limb(b, [pt(M, 0, -.085, 1.69), pt(M, 0, -.135, 1.695), pt(M, .01, -.165, 1.62), pt(p.Mc, .0, -.175, 1.50), pt(p.Mc, 0, -.150, 1.40)], [.016, .026, .030, .026, .006], [.016, .026, .028, .022, .006], 9, 'ppl_hair', rnd=.5, fold=.08)
    if hat == 'beanie':
        Q, a = skull(.016, 16, np.r_[1.640, 1.642, 1.672, 1.675, np.linspace(1.70, 1.752, 6)]); Q[0] = skull(.004, 16, [1.640])[0][0]; Q[3:, :, :2] *= .965; Q[1:3, :, :2] *= 1.035; Q[4:, :, 2] += np.linspace(.004, .028, 6)[:, None]; loft(b, X(M, Q), 'ppl_knit'); ball(b, pt(M, 0, -.01, 1.787), .020, 'ppl_knit', 8, 5)
    if hat == 'cap':
        Q, a = skull(.015, 20, np.r_[1.668, np.linspace(1.67, 1.752, 8)]); Q[0, :, :2] *= .97; Q[2:, :, 2] += np.linspace(.0, .016, 7)[:, None]; loft(b, X(M, Q), 'ppl_acc', .4); t = np.linspace(-1.05, 1.05, 11)
        I = np.stack([.083 * np.sin(t), .100 * np.cos(t) + .004, 1.678 + 0 * t], 1); O = np.stack([.088 * np.sin(t), .100 * np.cos(t) + .078 * np.cos(t * .95) ** .5, 1.668 - .022 * np.abs(t) ** 2], 1); k = np.arange(10)
        for dz, fl in ((.004, 0), (-.004, 1)): b.add(X(M, np.vstack([I, O]) + [0, 0, dz]), np.stack([k + 1, k, k + 11, k + 12], 1)[:, ::-1 if fl else 1], 'ppl_acc', None, .45, True)
        ball(b, pt(M, 0, -.002, 1.772), .009, 'ppl_acc', 7, 4)
    if hat in ('brim', 'flat'):
        a = np.arange(22) * TAU / 22; pr = [(.105, 1.684), (.162, 1.672), (.164, 1.679), (.108, 1.694), (.103, 1.700), (.099, 1.745), (.090, 1.782), (.060, 1.790), (.02, 1.782)] if hat == 'brim' else [(.094, 1.692), (.114, 1.698), (.124, 1.712), (.112, 1.742), (.070, 1.764), (.02, 1.768)]
        Q = np.array([np.stack([r * .90 * np.cos(a), r * 1.10 * np.sin(a) + .0, z + .010 * np.cos(2 * a) * (r > .12)], 1) for r, z in pr]); loft(b, X(M, Q), 'ppl_acc', .5)
        if hat == 'brim': Q = np.array([np.stack([r * .905 * np.cos(a), r * 1.105 * np.sin(a), 0 * a + z], 1) for r, z in ((.101, 1.695), (.107, 1.697), (.104, 1.722), (.098, 1.724))]); loft(b, X(M, Q), 'ppl_black', .5)
    if V.get('glasses'): b.add(X(M, [(-.064, .097, 1.630), (.064, .097, 1.630), (.062, .098, 1.606), (-.062, .098, 1.606)]), [3, 2, 1, 0], 'ppl_black', None, .5)


def hand(b, M2, W, sd, grip):
    m = T(*W) @ np.block([[M2[:3, :3], np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]]); c = .055 if grip else .022
    P = [pt(m, 0, 0, .015), pt(m, 0, .002, -.03), pt(m, 0, .006, -.075), pt(m, -sd * c * .4, .012, -.115), pt(m, -sd * c, .016, -.150 + c * .5), pt(m, -sd * c * 1.5, .018, -.170 + c)]
    limb(b, P, [.020, .021, .022, .019, .016, .008], [.026, .036, .043, .040, .034, .018], 8, 'ppl_skin', side=m[:3, 0], rnd=.5); limb(b, [pt(m, 0, .028, -.03), pt(m, -sd * .010, .056, -.062), pt(m, -sd * .022, .060, -.092)], [.013, .012, .006], [.013, .012, .006], 6, 'ppl_skin', side=m[:3, 0], rnd=.5)
    return pt(m, -sd * .012, .010, -.095)


def shoe(b, A, q, tb, sd, V):
    boot = V.get('boot', 0); m = T(*A) @ R(-sd * 7) @ R(-q, 'x') @ T(0, 0, -ANK); st = np.array([(-.068, .016, .050), (-.057, .032, .083), (-.030, .038, .102), (.020, .040, .096), (.065, .0425, .077), (.115, .047, .058), (.160, .044, .046), (.192, .031, .036), (.206, .012, .026)]); a = np.arange(10) * TAU / 10
    Q = np.stack([np.outer(st[:, 1], np.sin(a)), np.repeat(st[:, :1], 10, 1), .016 + (st[:, 2] - .016)[:, None] * (.5 + .5 * np.cos(a))[None]], -1); L_ = np.array([[(-w, y, z), (-w, y, z + .022), (w, y, z + .022), (w, y, z)] for y, w, z in zip(st[:, 0] * 1.03, st[:, 1] * 1.07, np.full(9, .0))])
    def bend(Q):                         # toes stay on the ground while the heel lifts
        k = ss(.105, .150, Q[..., 1]); r = math.radians(tb) * k; y, z = Q[..., 1] - .125, Q[..., 2]; return np.stack([Q[..., 0], np.where(k > 0, .125 + y * np.cos(r) - z * np.sin(r), Q[..., 1]), np.where(k > 0, y * np.sin(r) + z * np.cos(r), z)], -1)
    loft(b, X(m, bend(Q)), 'ppl_shoe', .5); loft(b, X(m, bend(L_)), V.get('sole', 'ppl_sole'), .5, smooth=False)
    if boot: limb(b, [pt(m, 0, -.012, .06), pt(m, 0, -.010, .12), pt(m, 0, -.006, .12 + boot * .5), pt(m, 0, -.004, .12 + boot)], [.040, .045, .052, .056], [.050, .050, .056, .060], 12, 'ppl_shoe', rnd=.5)


def body(b, p, V):
    """Trousers / legs, shoes, upper garments, arms, hands, head."""
    t = V['top']; e = {'shirt': .006, 'tee': .005, 'sweater': .012, 'hoodie': .017, 'jacket': .018, 'blazer': .016, 'puffer': .030, 'coat': .022, 'dress': .006}[t]; mo = 'ppl_nylon' if t == 'puffer' else 'ppl_outer'; sd_ = V['seed']
    # ---- legs
    kind = V.get('legs', 'trouser'); le = {'trouser': (.012, .020, .062), 'jeans': (.008, .012, .050), 'slim': (.003, .004, .038), 'bare': (0, 0, .032), 'tights': (.001, .001, .033)}[kind]; lm = {'bare': 'ppl_skin', 'tights': 'ppl_bottom'}.get(kind, 'ppl_bottom'); ns = 10
    if kind != 'bare': z = np.linspace(.79, 1.00 if t not in ('coat', 'dress') else 1.04, 7); loft(b, skin(p, torso_ring(V, z, np.full(7, .001), 18)), 'ppl_bottom', .5)
    for H, K, A, q, tb, sd in p.legs:
        k = 13; P = bez(H + np.array([-sd * .004, 0, .03]), K, A + np.array([0, -.004, .012 if kind in ('trouser', 'jeans') else .0]), k, .22); u = np.linspace(0, 1, k)
        rr = np.interp(u, [0, .12, .30, .48, .56, .68, .80, 1], [.090, .088, .076, .060, .057, .058, .047, le[2] if kind in ('trouser', 'jeans') else .034]) * (1 + (V.get('girth', 1) - 1) * .5); rr += np.interp(u, [0, .10, .26, .5, .85, 1], [-.020, -.006, le[0], le[0], le[1], 0.0 if kind != 'trouser' else .004])
        if kind in ('trouser', 'jeans'): rr[-3:] += np.array([.002, .006, .0]) * (1 if sd > 0 else .8)
        limb(b, P, rr * .95, rr * 1.05, ns, lm, rnd=.5, fold=.035 if kind == 'trouser' else (.025 if kind == 'jeans' else 0), seed=sd * 2 + sd_); shoe(b, A, q, tb, sd, V)
    # ---- skirt / coat tails
    if V.get('skirt'): skirt(b, p, V, 'ppl_bottom', 1.04, V['skirt'], .010, V.get('flare', .03), seed=sd_, kf=8, rnd=.5)
    if t == 'dress': skirt(b, p, V, mo, 1.08, V['hem'], .008, V.get('flare', .05), seed=sd_, rnd=.5)
    if t == 'coat': skirt(b, p, V, mo, 1.06, V['hem'], e + .002, V.get('flare', .035), seed=sd_, kf=7, fold=.010, rnd=.5)
    # ---- torso
    hem = {'shirt': .86, 'tee': .87, 'sweater': .875, 'hoodie': .865, 'jacket': .85, 'blazer': .80, 'puffer': .83, 'coat': .955, 'dress': .965}[t]; hem = V.get('them', hem)
    torso(b, p, V, mo, hem, 1.478, e, .010 if t == 'puffer' else 0, 18, .0035, sd_, .5)
    if V.get('vee', t in ('blazer', 'coat', 'jacket')):                             # open collar: shirt front, tie, lapels
        z = np.linspace(1.20 if t == 'blazer' else 1.30, 1.476, 7); u = np.linspace(0, 1, 7); wd = .004 + .050 * u ** 1.3
        for d, w0, mt, rn in ((.004, 0, 'ppl_inner', .3),): a = np.pi / 2 + np.outer(wd / .13, np.linspace(1, -1, 7)); Q = np.array([torso_ring(V, z[i:i + 1], e * (1 - .75 * ss(1.41, 1.478, z[i:i + 1])) + d + w0, 0, a[i])[0] for i in range(7)]); i, j = np.meshgrid(np.arange(6), np.arange(6)); k = (i * 7 + j).ravel(); b.add(skin(p, Q.reshape(-1, 3)), np.stack([k, k + 1, k + 8, k + 7], 1)[:, ::-1], mt, None, rn, True)
        for s in (-1, 1):                                                            # lapels, 6 mm proud
            a = np.pi / 2 - s * np.stack([wd / .13 - .02, wd / .13 + .10 + .34 * u * (1 - .45 * u)], 1); Q = np.array([torso_ring(V, z[i:i + 1], e * (1 - .75 * ss(1.41, 1.478, z[i:i + 1])) + .010, 0, a[i])[0] for i in range(7)]); k = np.arange(6) * 2; F = np.stack([k, k + 1, k + 3, k + 2], 1); b.add(skin(p, Q.reshape(-1, 3)), F if s > 0 else F[:, ::-1], mo, None, .72, False)
        if V.get('tie'): Q = np.array([torso_ring(V, z[i:i + 1], e * .5 + .010, 0, np.pi / 2 + np.array([1, -1]) * w)[0] for i, w in enumerate((.13, .17, .17, .15, .13, .11, .15))]); k = np.arange(6) * 2; b.add(skin(p, Q.reshape(-1, 3)), np.stack([k, k + 1, k + 3, k + 2], 1)[:, ::-1], 'ppl_acc', None, .5)
    if t in ('blazer', 'coat', 'jacket', 'shirt', 'puffer'):                         # stand collar, open at the front
        a = np.linspace(np.pi / 2 - .5, np.pi / 2 + .5 - TAU, 17)[::-1] if False else np.linspace(np.pi / 2 + .55, np.pi / 2 - .55 + TAU, 17); h = {'puffer': .075, 'shirt': .030}.get(t, .045); r0 = np.array([.070, .060]) * (1.14 if t == 'puffer' else 1.0)
        cr = lambda r, z: np.stack([r * r0[0] * np.cos(a), -.016 + r * r0[1] * np.sin(a), np.full(17, z) - .022 * (np.sin(a) > 0) * np.sin(a)], 1); Q = X(p.Mc, np.vstack([cr(1.10, 1.462), cr(1.22, 1.462 + h), cr(1.06, 1.466 + h), cr(.96, 1.47)])); k = np.arange(16)
        for j in range(3): b.add(Q, np.stack([k + j * 17, k + 1 + j * 17, k + 18 + j * 17, k + 17 + j * 17], 1), mo if t != 'shirt' else mo, None, .6, True)
    if t == 'hoodie':
        a = np.linspace(-2.75, -.39, 9)                                              # hood lying on the shoulders
        limb(b, [pt(p.Mc, .088 * math.cos(q), -.020 + .092 * math.sin(q), 1.462 - .020 * abs(math.sin(q)) + .016) for q in a], np.interp(np.linspace(0, 1, 9), [0, .5, 1], [.016, .052, .016]), np.interp(np.linspace(0, 1, 9), [0, .5, 1], [.018, .036, .018]), 9, mo, side=(0, 0, 1), rnd=.6, fold=.05)
    if V.get('scarf'):
        a = np.arange(12) * TAU / 12; c = [pt(p.Mc, .074 * math.cos(q), -.012 + .072 * math.sin(q), 1.492 - .020 * math.sin(q)) for q in np.linspace(0, TAU, 15)]; limb(b, c, .030, .028, 8, 'ppl_knit', side=(0, 0, 1), rnd=.5, fold=.10)
        limb(b, [pt(p.Mc, .045, .075, 1.46), pt(p.Mc, .050, .125 + e, 1.36), pt(p.Mc, .052, .135 + e, 1.24), pt(p.Mc, .055, .130 + e, 1.12)], .050, .012, 8, 'ppl_knit', rnd=.5, fold=.08)
    # ---- arms
    hands = []
    for i, (S0, E, W, M2, sd) in enumerate(p.arms):
        short = t == 'tee'; inn = pt(p.Mc, sd * (V['shw'] - .060), -.014, 1.432); P = np.vstack([inn, pt(p.Mc, sd * (V['shw'] - .006), -.012, 1.420), bez(S0 + (E - S0) * .16, E, W, 10, .25)]); base = np.array([.048, .058, .056, .051, .047, .045, .0435, .042, .040, .036, .031, .027]) * (1 - .10 * V['f'])
        if short: limb(b, P, base * .88, base * .88, 10, 'ppl_skin', side=M2[:3, 0], rnd=.5); Q = np.vstack([P[:2], bez(S0 + (E - S0) * .16, E, W, 10, .25)[:4]]); limb(b, Q, base[:6] + np.linspace(.004, .012, 6), base[:6] + np.linspace(.004, .012, 6), 10, mo, side=M2[:3, 0], rnd=.5, fold=.03)
        else:
            r = base + e * np.linspace(.75, 1, 12) * np.where(np.arange(12) < 2, .8, 1); n = 12
            if t == 'puffer': P = np.stack([np.interp(np.linspace(0, 11, 24), np.arange(12), P[:, q]) for q in range(3)], 1); r = np.interp(np.linspace(0, 11, 24), np.arange(12), r) + .009 * (np.tile([1, -.4, .6], 8)[:24]); r[-1] = .032; n = 24
            limb(b, P, r, r, 10, mo, side=M2[:3, 0], rnd=.5, fold=.045 if t != 'puffer' else .01, seed=sd + sd_)
        pk = p.kind != 'walk' and p.kind != 'sit' and V.get('alt_arms' if p.kind == 'alt' else 'idle_arms', {}).get('pockets'); hands.append(W if pk else hand(b, M2, W, sd, i in V.get('grip', ())))
    head(b, p, V); return hands


# ================================================================= things people carry
def backpack(b, p, V, s=1.0, mat='ppl_acc'):
    m = p.Mc; e = .03; y = -.115 - e; soft(b, (-.155 * s, y - .165 * s, 1.43 - .44 * s), (.155 * s, y + .010, 1.43), mat, m, .30, 4, 18, .5); soft(b, (-.12 * s, y - .215 * s, 1.43 - .41 * s), (.12 * s, y - .14 * s, 1.43 - .19 * s), mat, m, .3, 4, 14, .7); b.tube([pt(m, -.03, y - .05, 1.425), pt(m, -.02, y - .05, 1.465), pt(m, .02, y - .05, 1.465), pt(m, .03, y - .05, 1.425)], .006, 'ppl_black', 5)
    for k in (-1, 1): limb(b, [pt(m, k * .085, y + .01, 1.40), pt(m, k * .098, -.06, 1.475), pt(m, k * .105, .03, 1.468), pt(m, k * .118, .125, 1.38), pt(m, k * .135, .135, 1.26), pt(m, k * .170, .02, 1.12), pt(m, k * .14, y + .02, 1.05)], .022, .007, 6, 'ppl_black', rnd=.3)
def sling(b, p, V, sd=-1, drop=.46, size=(.15, .055, .11), mat='ppl_acc'):
    m = p.Mc; x = sd * (V['shw'] + .045); z = 1.40 - drop; soft(b, (x - size[1], -size[0] - .02, z - size[2] * 2), (x + size[1], size[0] - .02, z), mat, m, .25, 4, 14, .5)
    b.add(X(m, [(x + sd * (size[1] + .004), y_, z_) for y_, z_ in ((-size[0] * .9, z - .02), (size[0] * .82, z - .02), (size[0] * .7, z - size[2]), (-size[0] * .75, z - size[2]))]), [0, 1, 2, 3] if sd > 0 else [3, 2, 1, 0], mat, None, .7); b.cyl(pt(m, x + sd * (size[1] + .003), 0, z - size[2] * .95), pt(m, x + sd * (size[1] + .010), 0, z - size[2] * .95), .012, 'ppl_metal', 8)
    limb(b, [pt(m, x, -.13, z - .01), pt(m, x - sd * .045, -.065, 1.36), pt(m, sd * (V['shw'] - .045), -.015, 1.476), pt(m, x - sd * .035, .055, 1.36), pt(m, x, .11, z - .01)], .012, .005, 5, 'ppl_black', rnd=.4)
def carry(b, h, kind, ph, sd, yaw=0):
    """Hanging from the hand point h, upright, with a little pendulum swing."""
    sw = 7 * math.sin(TAU * ph + (0 if sd > 0 else math.pi)); m = T(*h) @ R(sw, 'x') @ R(yaw)
    if kind in ('shop', 'shop_w', 'shop_acc'):
        mt = {'shop': 'ppl_kraft', 'shop_w': 'ppl_white', 'shop_acc': 'ppl_acc'}[kind]; m = m @ T(sd * .03, 0, 0); w, d, z0, z1 = .060, .155, -.47, -.14
        V = np.array([(-w, -d, z0), (w, -d, z0), (w, d, z0), (-w, d, z0), (-w * .7, -d * 1.04, z1), (w * .7, -d * 1.04, z1), (w * .7, d * 1.04, z1), (-w * .7, d * 1.04, z1), (0, -d * .96, z1 - .10), (0, d * .96, z1 - .10)]); b.add(X(m, V), [(0, 3, 2, 1), (1, 2, 6, 5), (3, 0, 4, 7)], mt, None, .5)
        b.add(X(m, V), [(0, 1, 8), (1, 5, 8), (5, 4, 8), (4, 0, 8), (2, 3, 9), (3, 7, 9), (7, 6, 9), (6, 2, 9)], mt, None, .42); b.add(X(m, V * [.9, .95, 1] + [0, 0, -.03]), [4, 5, 6, 7], 'ppl_white', None, .5); b.add(X(m, [(sd * (w + .002), -d * .5, -.38), (sd * (w + .002), d * .5, -.38), (sd * (w * .86 + .002), d * .5, -.26), (sd * (w * .86 + .002), -d * .5, -.26)]), [0, 1, 2, 3] if sd > 0 else [3, 2, 1, 0], 'ppl_acc' if kind != 'shop_acc' else 'ppl_white', None, .5)
        for s in (-1, 1): b.tube([pt(m, s * w * .7, -.06, z1), pt(m, s * .008, -.03, -.008), pt(m, s * .008, .03, -.008), pt(m, s * w * .7, .06, z1)], .004, 'ppl_black', 4)
    if kind == 'brief': soft(b, (-.045, -.20, -.36), (.045, .20, -.07), 'ppl_leather', m, .10, 8, 16, .5); b.tube([pt(m, 0, -.07, -.08), pt(m, 0, -.055, 0), pt(m, 0, .055, 0), pt(m, 0, .07, -.08)], .009, 'ppl_leather', 6); b.box((-.047, -.20, -.15), (.047, .20, -.143), 'ppl_black', 0, m)
    if kind == 'umbrella': b.tube([pt(m, 0, .05, -.02), pt(m, 0, .05, .03), pt(m, 0, -.01, .03), pt(m, 0, 0, -.06)], .009, 'ppl_leather', 6); limb(b, [pt(m, 0, 0, z) for z in (-.04, -.10, -.22, -.45, -.66, -.74)], [.010, .020, .034, .027, .012, .004], [.010, .020, .034, .027, .012, .004], 10, 'ppl_acc', fold=.10); b.cyl(pt(m, 0, 0, -.73), pt(m, 0, 0, -.80), .004, 'ppl_metal', 5)
    if kind == 'cane': b.cyl(pt(m, 0, .0, .02), np.r_[(h + [0, .02, 0])[:2], .012], .011, 'ppl_leather', 7); b.tube([pt(m, 0, -.045, .025), pt(m, 0, .06, .03)], .013, 'ppl_leather', 6)
def cup(b, h, M2): u = np.array([0, 0, 1.]); q = h + [0, .012, -.035]; b.cyl(q, q + u * .115, .028, 'ppl_white', 12, .038); b.cyl(q + u * .03, q + u * .08, .0325, 'ppl_kraft', 12, .037, False); b.cyl(q + u * .115, q + u * .127, .040, 'ppl_black', 12, .036)
def phone(b, p, h):
    f = pt(p.Mh, 0, .07, 1.63); n = f - h; n /= np.linalg.norm(n); m, _ = frame(h + n * .012, h + n * .1, (0, 0, 1)); b.box((-.037, -.055, 0), (.037, .095, .008), 'ppl_black', .002, m, .5); b.add([pt(m, *q) for q in ((-.033, -.050, .0085), (.033, -.050, .0085), (.033, .090, .0085), (-.033, .090, .0085))], [0, 1, 2, 3], 'ppl_screen', None, .5)


def wheel(b, c, r, w, m): b.cyl(pt(m, c[0] - w / 2, c[1], c[2]), pt(m, c[0] + w / 2, c[1], c[2]), r, 'ppl_rubber', 16); b.cyl(pt(m, c[0] - w / 2 - .003, c[1], c[2]), pt(m, c[0] + w / 2 + .003, c[1], c[2]), r * .62, 'ppl_metal', 12)
def stroller(b, hs):
    y0 = float(np.mean([h[1] for h in hs])); zh = float(np.mean([h[2] for h in hs])); m = T(0, y0, 0)
    b.tube([pt(m, -.20, 0, zh), pt(m, .20, 0, zh)], .014, 'ppl_black', 7)
    for s in (-1, 1):
        x = s * .23; b.tube([pt(m, s * .20, 0, zh), pt(m, x, .04, zh - .04), pt(m, x, .40, .50), pt(m, x * .9, .80, .12)], .012, 'ppl_metal', 6, .05); b.tube([pt(m, x, .30, .62), pt(m, x, .13, .13)], .012, 'ppl_metal', 6); wheel(b, (x + s * .03, .13, .13), .13, .035, m); wheel(b, (x * .9, .80, .085), .085, .03, m)
    a = np.linspace(0, np.pi, 9)                                                                 # canopy: ribbed half dome
    for k, (t0, t1) in enumerate(zip(np.linspace(-.75, .95, 6)[:-1], np.linspace(-.75, .95, 6)[1:])):
        Q = [np.stack([.235 * np.cos(a), .42 + .30 * np.sin(a) * math.sin(t) * 1.0 - .02, .66 + .30 * np.sin(a) * math.cos(t)], 1) for t in (t0, t1 + .05)]; n = 9; i = np.arange(8); F = np.stack([i, i + 1, i + 1 + n, i + n], 1); VV = X(m, np.vstack(Q)); b.add(VV, F, 'ppl_acc', None, .3 + .1 * (k % 2), True); b.add(VV, F[:, ::-1], 'ppl_acc', None, .3, True)
    soft(b, (-.20, .22, .34), (.20, .78, .50), 'ppl_acc', m, .2, 5, 16, .4); soft(b, (-.17, .20, .42), (.17, .36, .78), 'ppl_black', m, .2, 5, 14, .4); soft(b, (-.15, .34, .46), (.15, .76, .60), 'ppl_white', m, .3, 4, 14, .6); ball(b, pt(m, 0, .36, .70), .062, 'ppl_skin', 10, 7); soft(b, (-.18, .30, .16), (.18, .62, .30), 'ppl_black', m, .2, 5, 12, .4)
def suitcase(b, h, sd):
    ang = math.degrees(math.atan2(.34, h[2] - .10)); m = T(h[0] + sd * .03, h[1], h[2]) @ R(-ang, 'x') ; L = (h[2] - .05) / math.cos(math.radians(ang)); z0 = -L + .05
    b.tube([pt(m, -.07, 0, z0 + .5), pt(m, -.07, 0, 0), pt(m, .07, 0, 0), pt(m, .07, 0, z0 + .5)], .008, 'ppl_metal', 6, .02); soft(b, (-.19, -.12, z0 + .03), (.19, .12, z0 + .60), 'ppl_acc', m, .10, 7, 20, .5)
    for x in (-.11, -.04, .04, .11): b.box((x - .008, -.124, z0 + .09), (x + .008, .124, z0 + .55), 'ppl_acc', .003, m, .75)
    for s in (-1, 1): wheel(b, (s * .15, -.08, z0 + .005), .035, .03, m)
def dog(b, ph, h, static):
    """Medium dog trotting ahead on a leash."""
    m = T(.46, .95, 0); mt = 'ppl_dog'; tr = 0 if static else 1; bb = .012 * math.sin(2 * TAU * ph * 2) * tr
    limb(b, [pt(m, 0, y, z + bb) for y, z in ((-.30, .42), (-.25, .44), (-.10, .43), (.10, .42), (.24, .44), (.33, .50))], [.04, .085, .078, .092, .095, .055], [.04, .088, .085, .105, .10, .06], 12, mt, rnd=.5); limb(b, [pt(m, 0, .28, .48 + bb), pt(m, 0, .37, .60 + bb), pt(m, 0, .42, .66 + bb)], [.07, .055, .05], [.07, .055, .05], 10, mt, rnd=.5)
    limb(b, [pt(m, 0, .35, .68 + bb), pt(m, 0, .41, .695 + bb), pt(m, 0, .48, .68 + bb), pt(m, 0, .56, .65 + bb), pt(m, 0, .60, .64 + bb)], [.035, .062, .056, .032, .018], [.035, .062, .055, .032, .018], 10, mt, rnd=.5); ball(b, pt(m, 0, .605, .652 + bb), .012, 'ppl_black', 6, 4)
    for s in (-1, 1): b.add(X(m, [(s * .045, .40, .74 + bb), (s * .075, .41, .72 + bb), (s * .085, .42, .645 + bb), (s * .055, .44, .67 + bb)]), [[0, 1, 2, 3], [3, 2, 1, 0]], 'ppl_dog_dark', None, .5)
    limb(b, [pt(m, 0, -.28, .45 + bb), pt(m, .02 * math.sin(TAU * ph * 2), -.40, .54), pt(m, .05 * math.sin(TAU * ph * 2), -.46, .66)], [.022, .018, .008], [.022, .018, .008], 7, mt, rnd=.5)
    for s, y, o in ((-1, .22, 0), (1, .22, .5), (-1, -.22, .5), (1, -.22, 0)):
        q = TAU * (ph * 2 + o); f = .13 * math.cos(q) * tr; lift = .05 * max(0, -math.sin(q)) * tr; limb(b, [pt(m, s * .06, y, .42 + bb), pt(m, s * .06, y + f * .4 + (.03 if y > 0 else -.05), .23 + lift * .6), pt(m, s * .06, y + f, .035 + lift), pt(m, s * .06, y + f + .04, .018 + lift)], [.045, .026, .019, .020], [.055, .028, .019, .018], 8, mt, rnd=.5)
    b.tube([h, (h + pt(m, 0, .34, .60)) / 2 - [0, 0, .06], pt(m, 0, .34, .62 + bb)], .005, 'ppl_red', 5); Q = np.arange(12) * TAU / 12; limb(b, [pt(m, .062 * math.cos(k), .335 + .03 * math.sin(k), .575 + .058 * math.sin(k) + bb) for k in np.linspace(0, TAU, 11)], .012, .008, 5, 'ppl_red')


# ================================================================= the cast
def _v(f, H, top, **k): return dict(f=f, H=H, top=top, shw=.160 if f else .182, seed=len(k) + H * 7, **k)
PH, CR, PK, GE = dict(phone=True), dict(crossed=True), dict(pockets=True), dict(gesture=True)
CAST = [
    _v(0, 1.80, 'blazer', tie=True, hair='short', carry=(None, 'brief'), grip=(1,), arms=dict(R=(.35, 5, 12, 5)), idle_arms=GE, alt_arms=PH, sole='ppl_black'),                           # 0 office man with briefcase
    _v(0, 1.82, 'coat', hem=.46, scarf=True, hair='short', carry=(None, 'umbrella'), grip=(1,), arms=dict(R=(.5, 6, 14, 5)), idle_arms=PK, alt_arms=GE, girth=1.06),                       # 1 long overcoat, closed umbrella
    _v(0, 1.77, 'hoodie', legs='jeans', hair='curly', pack=1.0, sole='ppl_sole_white', idle_arms=PH, alt_arms=PK),                                                                          # 2 hoodie, backpack
    _v(0, 1.75, 'tee', legs='jeans', hair='crop', glasses=True, arms=dict(R=(30, 4, 104, 24), nod=-20), phone=True, grip=(1,), idle_arms=PH, alt_arms=GE, sole='ppl_sole_white'),           # 3 T-shirt, looking at phone
    _v(0, 1.78, 'puffer', legs='jeans', hat='beanie', hair='crop', cup=1, arms=dict(R=(14, 8, 96, 14)), grip=(1,), idle_arms=PK, alt_arms=dict(R=(24, 8, 104, 16)), boot=.06, girth=1.05), # 4 puffer, beanie, coffee
    _v(0, 1.74, 'jacket', legs='trouser', hat='cap', hair='crop', carry=('shop', None), grip=(0,), arms=dict(L=(.4, 8, 12, 5)), idle_arms=GE, alt_arms=CR, sole='ppl_sole_white', girth=1.14), # 5 bomber, cap, paper bag
    _v(1, 1.68, 'coat', hem=.42, legs='tights', hair='long', sling=-1, boot=.20, idle_arms=GE, alt_arms=PH, flare=.055),                                                                    # 6 long coat, long hair, handbag
    _v(1, 1.66, 'blazer', them=.86, legs='bare', skirt=.54, hair='bun', sling=1, idle_arms=PH, alt_arms=CR, swing=20, sole='ppl_black'),                                                    # 7 blazer and pencil skirt
    _v(1, 1.67, 'dress', hem=.40, legs='bare', hair='long', hat='brim', flare=.11, carry=(None, 'shop_w'), grip=(1,), arms=dict(R=(.4, 8, 14, 5)), idle_arms=GE, alt_arms=PK),              # 8 summer dress, wide hat
    _v(1, 1.65, 'puffer', legs='slim', hair='pony', cup=1, arms=dict(R=(16, 8, 98, 16)), grip=(1,), idle_arms=dict(R=(22, 8, 102, 16)), alt_arms=GE, sole='ppl_sole_white', them=.90),      # 9 short puffer, leggings, coffee
    _v(1, 1.63, 'sweater', legs='jeans', hair='bob', carry=('shop_acc', 'shop'), grip=(0, 1), arms=dict(L=(.35, 11, 10, 4), R=(.35, 11, 10, 4)), idle_arms={}, alt_arms=PK, boot=.10),      # 10 shopping bags
    _v(0, 1.71, 'jacket', hat='flat', hair='short', them=.80, carry=(None, 'cane'), grip=(1,), arms=dict(R=(16, 8, 26, 4)), idle_arms=dict(R=(14, 8, 26, 4)), alt_arms=dict(R=(14, 8, 26, 4)), swing=14, girth=1.16, lean=7), # 11 old man, flat cap, stick
    _v(0, 1.22, 'hoodie', legs='jeans', hair='short', pack=.86, head=1.26, swing=32, idle_arms=GE, alt_arms=PK, sole='ppl_sole_white'),                                                     # 12 child with school bag
    _v(1, 1.68, 'jacket', legs='jeans', hair='pony', stroller=True, grip=(0, 1), arms=dict(L=(16, 5, 62, 8), R=(16, 5, 62, 8)), idle_arms={}, alt_arms={}, sole='ppl_sole_white'),          # 13 stroller
    _v(0, 1.79, 'sweater', legs='jeans', hair='short', dog=True, grip=(1,), arms=dict(R=(26, 10, 30, 0)), idle_arms={}, alt_arms={}, boot=.06),                                              # 14 dog walker
    _v(1, 1.70, 'coat', hem=.60, legs='slim', hair='bob', scarf=True, suitcase=True, grip=(1,), arms=dict(R=(-24, 9, 8, 0)), idle_arms=dict(R=(-20, 9, 8, 0)), alt_arms=dict(R=(-20, 9, 8, 0)), boot=.16), # 15 suitcase
]
SITTERS = [0, 2, 3, 5, 9, 10]                                                        # trouser wearers only
PER = NW + 2 * NI


@lru_cache(maxsize=None)
def person(v, pose_='walk', i=0):
    V = CAST[v]; b = MB(f'person{v}'); p = pose(pose_, i, V); ph = i / NW if pose_ == 'walk' else .25; h = body(b, p, V); sit = pose_ == 'sit'; alt = pose_ == 'alt'
    if V.get('pack') and not sit: backpack(b, p, V, V['pack'])
    if V.get('sling'): sling(b, p, V, V['sling'])
    if not sit:
        A = V.get('alt_arms' if alt else 'idle_arms', {}) if pose_ != 'walk' else {}; busy = {1: bool(A.get('phone') or A.get('gesture') or A.get('crossed') or A.get('pockets')), 0: bool(A.get('crossed') or A.get('pockets'))}
        for s, k in enumerate(V.get('carry', ())):
            if not k: continue
            if busy[s]:
                if k in ('brief', 'shop', 'shop_w', 'shop_acc'): carry(b, np.array([(-1, 1)[s] * .30, .02, {'brief': .37}.get(k, .48)]), k, 0, (-1, 1)[s])          # set down beside the feet
            else: carry(b, h[s], k, ph, (-1, 1)[s])
        if V.get('cup') and not busy[1]: cup(b, h[1], p.arms[1][3])
        if (V.get('phone') and pose_ == 'walk') or A.get('phone'): phone(b, p, h[1])
        if V.get('stroller'): stroller(b, h)
        if V.get('suitcase'): suitcase(b, h[1], 1)
        if V.get('dog'): dog(b, ph, h[1], pose_ != 'walk')
    elif i == 1: phone(b, p, h[1])
    k = V['H'] / 1.75; b.b = [(Q * k, *r) for Q, *r in b.b]; return b.mesh(f'p{v:02d}_{pose_}_{i:02d}')


def library():
    """All person meshes in table order: v*PER + phase | + NW + sway | + NW + NI + sway; sitters after len(CAST)*PER."""
    L = [person(v, k, i) for v in range(len(CAST)) for k, n in (('walk', NW), ('idle', NI), ('alt', NI)) for i in range(n)]; return L + [person(v, 'sit', i) for v in SITTERS for i in range(2)]


# ================================================================= walkable plan (0.25 m grid built from the real street module)
GX, GY, GW, GH, CELL = -60.0, -95.0, 304, 1228, .25
WALKABLE = [(-24.2, -95, -14.75, -28.6), (-24.2, -30, -11.75, -10.95), (-49.2, -74.2, -24, -15.8), (-60, -15.4, -20, -10.95), (-49.2, -95, -42.7, -74), (-21.2, -11.2, -14.1, 0),            # west, plaza, front walk, crosswalk A
            (-60, -.3, -12.35, 3.1), (-17.7, -.3, -12.35, 71.6), (-60, 66.6, -12.35, 71.6), (-19.3, 71.4, -13.3, 98.6), (-60, 98.4, -13.0, 104.6), (-18.4, 98.4, -13.0, 212),
            (10.65, -95, 14.7, -10.95), (10.95, -11.2, 14.1, 0), (10.35, -.3, 14.2, 71.6), (8.7, 71.4, 12.3, 98.6), (8.4, 98.4, 12.8, 212)]
LANE_X0, LANE_W, LANE = -68.0, 136, [(-65.2, 3.0, -57.55, 71.6), (-65.2, -.3, -37, 3.1), (-65.2, 66.6, -37, 71.6)]          # pedestrian street west of MID, planned on its own grid so the rest of the crowd never moves
def _solid():
    """Walls, beds and buildings people cannot walk through (polygons)."""
    r = lambda a, b, c, d: [(a, b), (c, b), (c, d), (a, d)]
    def seg(P, Q, w0, w1): P, Q = np.array(P, float), np.array(Q, float); d = (Q - P) / np.linalg.norm(Q - P); n = np.array([-d[1], d[0]]); return [P + n * w0, Q + n * w0, Q + n * w1, P + n * w1]
    a = np.linspace(0, TAU, 20)[:-1]
    return [[(-32.1, -21.4), (-30.5, -15.9), (-24.4, -15.9), (-24.4, -48.3), (-31.2, -52.7), (-32.1, -51.0)], seg((-37.7, -25.2), (-30.35, -16.0), .1, -1.1), seg((-38.25, -15.2), (-43.9, -22.9), -.1, 1.1), r(-53, -15.7, -38.2, -15.0), r(-53, -24.8, -49.0, -15),
            [(-40.1 + 2.5 * math.cos(q), -35.35 + 4.0 * math.sin(q)) for q in a], r(-46.75, -37.6, -43.75, -31.0), r(-46.75, -47.6, -43.75, -41.0), seg((-34.1, -61.6), (-24.15, -55.75), .1, -.55), seg((-32.9, -69.3), (-24.1, -64.2), .1, -.55),
            [(-31.3, -55.8), (-24.5, -51.3), (-24.2, -48.0), (-31.2, -52.6)], r(-42.4, -96, -17.8, -74.3), [(-26 + .832 * a - .555 * c, -50.9 + .555 * a + .832 * c) for a, c in ((-4.5, .4), (-4.5, -2.3), (-3.3, -2.3), (-3.3, -5.4), (1.1, -5.4), (1.1, -2.3), (1.6, -2.3), (1.6, .4))]]


def _street():
    """Furniture [(kind, 4x4)], footprints {kind: (x0, y0, x1, y1)} and cafe chairs {kind: [4x4]}, read from assets/street.py without building it."""
    try:
        from assets import street as s
        rec, foot, chairs = [], {}, {}; g = dict(vars(s)); g['prop'] = lambda k: k; g['place'] = lambda k, m, *a: rec.append((k, np.asarray(m, float))); g['instances'] = lambda n, src, ms, *a, **k: [rec.append((src[0], np.asarray(m, float))) for m in ms]
        types.FunctionType(s._furnish.__code__, g)(None)
        for k in sorted({k for k, _ in rec}):
            b = MB(k); ch = chairs.setdefault(k, [])
            if 'cafe' in k: q = dict(vars(s)); q['_chair'] = lambda b_, x, y, a, c, ch=ch: ch.append(T(x, y) @ R(a)); q['_cafe'] = types.FunctionType(s._cafe.__code__, q); types.FunctionType(s.PROPS[k].__code__, q)(b)
            if not k.startswith('cafe'): s.PROPS[k](b)
            V = np.vstack([B[0] for B in b.b]); V = V[(V[:, 2] < 1.9) & (V[:, 2] > .08)]; foot[k] = (*V[:, :2].min(0), *V[:, :2].max(0)) if len(V) else (0, 0, 0, 0)
        return rec, foot, chairs, s.ground_z, list(s.TREEPITS)
    except Exception as e:
        print(f'[people] street layout not readable ({type(e).__name__}: {e}), using built-in plan'); return [], {}, {}, lambda x, y: .15, []


class Plan:
    """Walkability mask, clearance field and goal fields."""
    def __init__(self, x0=GX, w=GW, walk=WALKABLE, split=True, street=None):
        self.x0, self.w, self.split = x0, w, split; self.street = street or _street(); self.rec, self.foot, self.chairs, self.gz, pits = self.street; self.x = x0 + (np.arange(w) + .5) * CELL; self.y = GY + (np.arange(GH) + .5) * CELL; M = np.zeros((GH, w), bool)
        for x0, y0, x1, y1 in walk: M[np.ix_((self.y > y0) & (self.y < y1), (self.x > x0) & (self.x < x1))] = True
        P = _solid() + [[(x - .62, y - .62), (x + .62, y - .62), (x + .62, y + .62), (x - .62, y + .62)] for x, y in pits]
        flat = {'manhole', 'manhole2', 'plate', 'drain', 'grate', 'shed', 'jersey'}
        for k, m in self.rec:
            if k in flat: continue
            a, b, c, d = self.foot[k]; P.append([(m @ np.array([u, v, 0, 1]))[:2] for u, v in ((a, b), (c, b), (c, d), (a, d))])
        for Q in P: self._fill(M, np.array(Q, float))
        self.free = M; self.d = self._dist(M); self.hard = self.d; gy, gx = np.gradient(self.d, CELL); self.gx, self.gy = gx, gy; self.fields = {}
    def block(self, pts, rad=.32):
        """standing people become obstacles of the route fields"""
        a = np.arange(9) * TAU / 9 + .1
        for x, y in pts: self._fill(self.free, np.stack([x + rad * np.cos(a), y + rad * np.sin(a)], 1))
        self.d = self._dist(self.free); self.gy, self.gx = np.gradient(self.d, CELL); self.fields = {}
    def _fill(self, M, Q):
        (x0, y0), (x1, y1) = Q.min(0) - .3, Q.max(0) + .3; ix = np.flatnonzero((self.x > x0) & (self.x < x1)); iy = np.flatnonzero((self.y > y0) & (self.y < y1))
        if not len(ix) or not len(iy): return
        X_, Y_ = np.meshgrid(self.x[ix], self.y[iy]); ins = np.zeros(X_.shape, bool)
        for (ax, ay), (bx, by) in zip(Q, np.roll(Q, -1, 0)):
            if ay != by: ins ^= ((ay > Y_) != (by > Y_)) & (X_ < (bx - ax) * (Y_ - ay) / (by - ay) + ax)
        M[np.ix_(iy, ix)] &= ~ins
    @staticmethod
    def _eik(u, c, n):
        u, c = u.astype(np.float32), c.astype(np.float32)
        for _ in range(n):
            p = np.pad(u, 1, constant_values=1e6); a = np.minimum(p[1:-1, :-2], p[1:-1, 2:]); b = np.minimum(p[:-2, 1:-1], p[2:, 1:-1]); lo, hi = np.minimum(a, b), np.maximum(a, b); g = hi - lo
            u = np.minimum(u, np.where(g >= c, lo + c, (lo + hi + np.sqrt(np.maximum(2 * c * c - g * g, 0))) / 2))
        return u
    def _dist(self, M): return np.minimum(self._eik(np.where(M, 1e6, 0.), np.full(M.shape, CELL), 12), 3.0)
    def at(self, F, x, y): i = np.clip((np.asarray(x) - self.x0) / CELL - .5, 0, self.w - 1.001); j = np.clip((np.asarray(y) - GY) / CELL - .5, 0, GH - 1.001); a, b = i.astype(int), j.astype(int); u, v = i - a, j - b; return (F[b, a] * (1 - u) + F[b, a + 1] * u) * (1 - v) + (F[b + 1, a] * (1 - u) + F[b + 1, a + 1] * u) * v
    def goal(self, name):
        """Unit direction field (dx, dy) on a 0.5 m grid towards a goal strip, shortest smooth way round everything."""
        if name in self.fields: return self.fields[name]
        x0, y0, x1, y1 = GOALS[name]; i0, i1 = (0, self.w) if not self.split else (0, 196) if x0 < -5 else (264, GW); d = self.d[::2, i0:i1:2]; X_, Y_ = np.meshgrid(self.x[i0:i1:2], self.y[::2]); hd = self.hard[::2, i0:i1:2]; c = np.where(d > .22, .5 * (1 + 1.2 * np.exp(-(d - .25) / .25)), np.where(hd > .2, 3.0, 1e5)); src = (X_ > x0) & (X_ < x1) & (Y_ > y0) & (Y_ < y1) & (hd > .2)
        u = np.where(src, 0., 1e6); rows = int((Y_[src].min() if src.any() else 0 - GY) * 0) ; u = self._eik(u, c, 60)
        for _ in range(14):
            v = self._eik(u, c, 60)
            if np.abs(np.where((v < 1e4) | (u < 1e4), v - u, 0)).max() < 1e-3: break
            u = v
        p = np.pad(u, 1, constant_values=1e6); l, r, dn, up = p[1:-1, :-2], p[1:-1, 2:], p[:-2, 1:-1], p[2:, 1:-1]
        ex = np.where((l < u) & (l <= r), -(u - l), np.where(r < u, u - r, 0)); ey = np.where((dn < u) & (dn <= up), -(u - dn), np.where(up < u, u - up, 0)); ok = u < 1e4; ex, ey = np.where(ok, ex, 0), np.where(ok, ey, 0); n = np.hypot(ex, ey) + 1e-9; ex, ey = ex / n, ey / n
        for _ in range(2): ex, ey = ((np.roll(q, 1, 0) + np.roll(q, -1, 0) + np.roll(q, 1, 1) + np.roll(q, -1, 1) + 2 * q) / 6 for q in (ex, ey))
        self.fields[name] = (ex, ey, ok, i0); return self.fields[name]
    def steer(self, name, x, y): ex, ey, ok, i0 = self.goal(name); i = np.clip(((x - self.x0) / CELL - i0) / 2, 0, ex.shape[1] - 1).astype(int); j = np.clip((y - GY) / CELL / 2, 0, ex.shape[0] - 1).astype(int); return ex[j, i], ey[j, i]


GOALS = {'S': (-24, -95, -14, -93.5), 'PS': (-49, -95, -42, -93.5), 'N': (-18.5, 210, -13, 212), 'AwS': (-60, -15, -58.5, -10.9), 'AwN': (-60, -.5, -58.5, 3), 'BwS': (-60, 66, -58.5, 71.6), 'BwN': (-60, 98, -58.5, 104.7), 'PL': (-47, -58, -36, -56),
         'ES': (10, -95, 15, -93.5), 'EN': (8, 210, 13, 212),
         'WS': (-65.2, -.3, -57.6, 1.2), 'WN': (-65.2, 70.4, -57.6, 71.6), 'WSE': (-38.5, -.3, -37, 3.1), 'WNE': (-38.5, 66.6, -37, 71.6)}
# spawn zones: rectangle, walkers, goals
ZONES = [((-24, -92, -14.8, -11.5), 150, ('S', 'S', 'S', 'N', 'N', 'AwS', 'AwN', 'PL')), ((-49, -74, -33, -16), 88, ('PS', 'S', 'AwS', 'N', 'AwN', 'S', 'PL')), ((-34, -74, -24, -54), 16, ('S', 'PS', 'N')), ((-35.5, -50, -32, -23), 9, ('PS', 'AwS')), ((-49, -92, -42.8, -74), 12, ('PL', 'N', 'PS')),
         ((-58, -15, -20, -11), 24, ('AwS', 'S', 'N')), ((-21, -10.8, -14.3, -.4), 15, ('S', 'N', 'AwS', 'AwN')), ((-58, 0, -18, 3), 32, ('AwN', 'S', 'N')), ((-17.6, 0, -12.6, 71), 92, ('S', 'N', 'N', 'S', 'AwN', 'BwS')), ((-58, 67, -18, 71), 14, ('BwS', 'N', 'S')),
         ((-19, 72, -13.5, 98), 14, ('N', 'S')), ((-58, 99, -19, 104), 20, ('BwN', 'N', 'S')), ((-18, 99, -13.2, 205), 74, ('N', 'S', 'S', 'BwN')),
         ((10.8, -92, 14.5, -11.5), 62, ('ES', 'EN')), ((11.1, -10.8, 14, -.4), 7, ('ES', 'EN')), ((10.5, 0, 14, 71), 66, ('ES', 'EN')), ((8.9, 72, 12.2, 98), 9, ('ES', 'EN')), ((8.6, 99, 12.6, 205), 48, ('ES', 'EN'))]
LANE_ZONES = [((-64.8, 20, -58, 50), 74, ('WN', 'WS', 'WN', 'WS', 'WSE', 'WNE')), ((-64.8, 3.5, -58, 22), 34, ('WN', 'WN', 'WNE')), ((-64.8, 48, -58, 70.5), 46, ('WS', 'WS', 'WSE'))]
face = lambda dx, dy: math.degrees(math.atan2(dy, dx)) - 90                       # yaw that turns +Y towards (dx, dy)


def _adder(P, r, out):
    def ok(x, y, gap=.62, c=.30): return P.at(P.d, x, y) > c and all((x - o[0]) ** 2 + (y - o[1]) ** 2 > gap * gap for o in out)
    def add(x, y, yaw, ps=None, v=None, **k):
        if not ok(x, y, **k): return False
        v = int(r.choice(len(CAST), p=VP)) if v is None else v; out.append((x, y, None, yaw, ps or str(r.choice(['idle', 'alt'])), v)); return True
    return add


def _groups(P, r, out, add, talk, solo):
    """conversation circles and people on their own inside the given rectangles (x0, y0, x1, y1, how many)"""
    # conversations
    for x0, y0, x1, y1, n in talk:
        for _ in range(n):
            for _t in range(40):
                x, y = r.uniform(x0, x1), r.uniform(y0, y1); m = int(r.choice([2, 2, 3, 3, 4])); ra = {2: .40, 3: .50, 4: .60}[m]
                if P.at(P.d, x, y) < ra + .40 or any((x - o[0]) ** 2 + (y - o[1]) ** 2 < (ra + .8) ** 2 for o in out): continue
                a0 = r.uniform(0, TAU)
                for q in range(m): a = a0 + q * TAU / m + r.normal(0, .16); s = ra * r.uniform(.94, 1.12); out.append((x + s * math.cos(a), y + s * math.sin(a), None, face(-math.cos(a), -math.sin(a)) + r.normal(0, 13), str(r.choice(['idle', 'alt'])), int(r.choice(len(CAST), p=VP))))
                break
    # people alone: on the phone, looking up, leaning near walls
    for x0, y0, x1, y1, n in solo:
        c = 0
        for _ in range(n * 12):
            x, y = r.uniform(x0, x1), r.uniform(y0, y1)
            if c < n and P.at(P.d, x, y) < 1.5 and add(x, y, r.uniform(0, 360), 'alt' if r.random() < .4 else 'idle', int(r.choice([0, 3, 2, 6, 7, 8, 1, 9, 10])) if r.random() < .75 else None): c += 1


def _queue(P, r, out, add, k, m, side):
    """customers lined up on one side (-1 = -X) of a cart, the vendor behind it"""
    hw = max(abs(q) for q in P.foot[k][::2]); n = int(r.integers(2, 5)); x, y = m[0, 3] + side * (hw + .48), m[1, 3] + r.uniform(-.4, .4); tx, ty = m[0, 3], m[1, 3]; a = r.uniform(-.5, .5) + (0 if side > 0 else math.pi); turn = r.choice([-1, 1]) * r.uniform(.25, .55)
    for q in range(n):
        if not add(x, y, face(tx - x, ty - y) + r.normal(0, 9), gap=.55, c=.18): break
        tx, ty = x, y; a += turn * (q > 0); x, y = x + .74 * math.cos(a), y + .74 * math.sin(a)
    out.append((m[0, 3] - side * (hw + .33), m[1, 3] + r.uniform(-.3, .3), None, face(side, 0) + r.normal(0, 12), 'alt', int(r.choice([3, 5, 2])))) if abs(m[0, 3] - side * (hw + .33)) > 11 and k.endswith('foodcart') else None


def _sitter(r, out): return lambda m, z=0.0: out.append((*(pt(m, 0, 0, z)), face(*(np.asarray(m)[:2, :2] @ [0, 1.])), 'sit', int(r.integers(0, len(SITTERS) * 2))))


def _lane_statics(P, r):
    """the pedestrian street: cart queues, cafe tables, benches, conversations, people on their own"""
    out = []; add = _adder(P, r, out); sit = _sitter(r, out); here = [(k, m) for k, m in P.rec if m[0, 3] < -57 and 3 < m[1, 3] < 72]
    for k, m in here:
        if k == 'ped_foodcart': _queue(P, r, out, add, k, m, -1 if m[0, 3] > -61.5 else 1)
        if k.startswith('ped_cafe'): [sit(m @ c) for c in P.chairs.get(k, ()) if r.random() < .62]
        if k == 'ped_bench': [sit(m @ T(x + r.normal(0, .05), -.02, .01)) for x in (-.62, 0, .62) if r.random() < .5]
    _groups(P, r, out, add, ((-64.4, 5, -58.4, 27, 4), (-64.4, 27, -58.4, 48, 5), (-64.4, 48, -58.4, 70, 5)), ((-65, 4, -57.8, 36, 9), (-65, 36, -57.8, 71, 11))); return out


def _statics(P, r):
    """Standing, queueing, talking, waiting and sitting people: (x, y, z, yaw, pose, variant or sitter index)."""
    out = []
    add = _adder(P, r, out)
    # queues on the pavement side of every cart, with the vendor behind
    for k, m in P.rec:
        if k not in ('foodcart', 'vendor'): continue
        _queue(P, r, out, add, k, m, -1 if m[0, 3] < 0 else 1)
    # kerb clusters waiting to cross the avenue, looking across or at the traffic
    for x0, x1, y0, y1, dx, n in ((-13.4, -11.95, -22.5, -16.6, 1, 11), (-14.4, -12.6, 5, 10.2, 1, 9), (10.75, 12.2, -22.5, -16.6, -1, 9), (10.5, 12, 5, 10.2, -1, 8), (-14.4, -12.6, 41, 47, 1, 5), (10.5, 12, 41, 47, -1, 4), (-14.2, -12.6, 66.8, 70.5, 1, 7), (10.5, 12, 66.8, 70.5, -1, 6), (-15, -13.4, 99.2, 104, 1, 6), (8.7, 10.3, 99.2, 104, -1, 4)):
        c = 0
        for _ in range(90):
            if c < n and add(x0 + (x1 - x0) * r.beta(1.2, 2.2) if dx < 0 else x1 - (x1 - x0) * r.beta(1.2, 2.2), r.uniform(y0, y1), face(dx, 0) + r.normal(0, 24), c=.16): c += 1
    _groups(P, r, out, add, ((-48, -73, -34, -53, 10), (-43, -50, -35.8, -42, 2), (-48, -30, -39, -16.5, 4), (-32, -73, -25, -57, 3), (-23.5, -90, -18, -14, 6), (-56, -14, -24, -12, 2), (-56, 0, -20, 2.6, 2), (-17, 8, -14.5, 66, 3), (11, 10, 13.6, 66, 3), (11.4, -90, 14, -24, 4), (-57, 99, -20, 104, 4), (-18, 106, -14.5, 200, 6), (9, 106, 12, 200, 3)),
            ((-48, -73, -34, -53, 11), (-49, -50, -34, -17, 13), (-24, -90, -15, -12, 17), (11, -90, 14.6, -12, 12), (-56, 0, -18, 3, 8), (-17.6, 5, -12.6, 70, 12), (10.6, 5, 14, 70, 14), (-57, 99, -14, 104.4, 8), (-18, 106, -13.4, 200, 10), (8.8, 106, 12.6, 200, 8), (-56, -15, -22, -11.3, 6)))
    # seats
    sit = _sitter(r, out)
    for k, m in P.rec:
        if k.startswith('cafe'): [sit(m @ c) for c in P.chairs.get(k, ()) if r.random() < .62]
        if k == 'bench': [sit(m @ T(x + r.normal(0, .05), -.02, .01)) for x in (-.62, 0, .62) if r.random() < .5]
    y = -22.6
    while y > -49.6: sit(T(-31.55, y, 1.06 - .46) @ R(90 + r.normal(0, 8))) if r.random() < .45 and abs(y + 37.7) > .6 else None; y -= r.choice([.62, .66, 1.3, 2.1])
    return out


VP = np.array([10, 7, 10, 9, 9, 8, 9, 8, 5, 8, 8, 4, 0, 0, 0, 0], float); VP /= VP.sum()               # standers
VW = np.array([11, 8, 11, 8, 9, 8, 9, 8, 5, 8, 7, 3, 2, 1.6, 1.6, 3], float); VW /= VW.sum()           # walkers
RAD = np.array([.27] * 12 + [.22, .52, .50, .38])


def _run_over(xy, margin=.50):
    """[N] True for tracks [N,F,2] that a vehicle of assets/traffic.py would touch, or that step onto cross street B once its traffic is about to start."""
    bad = np.zeros(len(xy), bool); b = (xy[..., 1] > 72.2) & (xy[..., 1] < 97.8)
    if xy.shape[1] > 1: bad |= (b[:, 1:] & ~b[:, :-1])[:, 60:].any(1) | b[:, 118:].any(1)
    try:
        from assets import traffic
        for t in range(0, FR, 4):
            q = xy[:, min(t, xy.shape[1] - 1)]
            for x, y, a, L, W, *_ in traffic.footprints(t): dx, dy = q[:, 0] - x, q[:, 1] - y; c, s = math.cos(a), math.sin(a); bad |= (np.abs(dx * c + dy * s) < L / 2 + margin) & (np.abs(dy * c - dx * s) < W / 2 + margin)
    except Exception as e: print(f'[people] no traffic to avoid ({type(e).__name__}: {e})')
    return bad


def simulate(seed='crowd', n=1.0, plan=None, statics=_statics, zones=ZONES, away=24, other=None):
    """other = a crowd simulated before this one: nobody here starts on or walks through it.
    -> dict(pos [N,FR,3], yaw [N,FR] degrees, idx [N,FR], var [N], scl [N,3]) : walkers first, then static people."""
    P = plan or Plan(); r = rng(seed); st = statics(P, r); hit = _run_over(np.array([[o[:2]] for o in st], float), .25); st = [o for o, h in zip(st, hit) if not h]; sx = np.array([[o[0], o[1]] for o in st if o[4] != 'sit']); P.block([(o[0], o[1]) for o in st]); W, goal, var, mate = [], [], [], []
    if other is not None: st = [o for o in st if np.hypot(*(other['pos'][:, ::6, :2] - o[:2]).transpose(2, 0, 1)).min() > .8]; sx = np.array([[o[0], o[1]] for o in st if o[4] != 'sit'])
    occ = [tuple(q) for q in sx] + ([] if other is None else [tuple(q) for q in other['pos'][:, 0, :2]])
    def clear(x, y, g=1.25): return P.at(P.d, x, y) > .34 and all((x - a) ** 2 + (y - b) ** 2 > g * g for a, b in occ)
    for (x0, y0, x1, y1), m, gs in zones:
        c = 0; want = int(round(m * n * 1.3))                                       # about a quarter is culled by the quality gate below
        for _ in range(want * 14):
            if c >= want: break
            x, y = r.uniform(x0, x1), r.uniform(y0, y1); g = str(r.choice(gs)); q = GOALS[g]
            if not clear(x, y) or (abs(x - (q[0] + q[2]) / 2) < away and abs(y - (q[1] + q[3]) / 2) < away): continue
            v = int(r.choice(len(CAST), p=VW)); W.append((x, y)); goal.append(g); var.append(v); mate.append(-1); occ.append((x, y)); c += 1
            if (v == 12 or r.random() < .24) and v not in (13, 14, 15):                                             # couples, parent with child
                ex, ey = P.steer(g, x, y); s = r.choice([-1, 1]); u, w = x - ey * .66 * s, y + ex * .66 * s
                if clear(u, w, .55): k = len(W) - 1; W.append((u, w)); goal.append(g); var.append(int(r.choice([6, 10, 5, 2]) if v == 12 else r.choice(12, p=VP[:12]))); mate[k] = k + 1; mate.append(k); occ.append((u, w)); c += 1
    p = np.array(W); N = len(p); var = np.array(var); mate = np.array(mate); goal = np.array(goal); A = np.vstack([p, sx]); rad = np.r_[RAD[var], np.full(len(sx), .25)]
    H = np.array([CAST[v]['H'] for v in var]); vp = np.clip(r.normal(1.36, .14, N), 1.02, 1.75) * np.where(var == 11, .68, 1) * np.where(var == 13, .9, 1); kid = mate[(mate >= 0)]; pr = np.flatnonzero(mate >= 0); vp[pr] = np.minimum(vp[pr], vp[mate[pr]]) * np.where((var[pr] == 12) | (var[mate[pr]] == 12), .9, 1)
    e = np.zeros((N, 2)); names = sorted(set(goal)); gi = {g: np.flatnonzero(goal == g) for g in names}
    def want_dir(): 
        q = np.zeros((N, 2))
        for g in names: q[gi[g], 0], q[gi[g], 1] = P.steer(g, p[gi[g], 0], p[gi[g], 1])
        l = np.linalg.norm(q, axis=1, keepdims=True); m = l[:, 0] > .25; e[m] = (q / (l + 1e-9))[m]; return e          # past the goal or on a ridge: carry on as before
    def lanes(d):
        c = np.clip((P.at(P.d, p[:, 0], p[:, 1]) - .7) / .6, 0, 1) * (np.abs(d[:, 1]) > .5) * (((np.abs(p[:, 0]) < 24.5) & ((p[:, 1] < -14) | (p[:, 1] > 3.5)))) * .85
        q = np.stack([d[:, 0] * (1 - c), np.where(c > 0, d[:, 1] * (1 - c) + np.sign(d[:, 1]) * c, d[:, 1])], 1); return q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9)
    v = want_dir() * vp[:, None]; dt = 1 / 24; rec = np.zeros((N, FR, 2)); dirs = np.zeros((N, FR, 2)); wob = r.uniform(0, TAU, (N, 2)); mid = np.arange(len(A)); M = np.r_[mate, np.full(len(sx), -2)]; warm = 40
    for t in range(-warm, FR):
        if (t + warm) % 6 == 0:
            A[:N] = p; D = ((p[:, None] - A[None]) ** 2).sum(-1); I, J = np.nonzero(D < 36); k = I != J; I2, J2 = I[k], J[k]; k &= M[J] != I; I, J = I[k], J[k]
        A[:N] = p; VA = np.vstack([v, np.zeros((len(sx), 2))]); w = .16 * np.sin(wob[:, 0] + t * dt * .8) + .07 * np.sin(wob[:, 1] + t * dt * 2.1); d = lanes(want_dir()); c, s = np.cos(w), np.sin(w); d = np.stack([d[:, 0] * c - d[:, 1] * s, d[:, 0] * s + d[:, 1] * c], 1)
        F = (d * vp[:, None] - v) / .5; x = p[I] - A[J]; q = v[I] - VA[J]; R_ = rad[I] + rad[J]; dd = np.linalg.norm(x, axis=1) + 1e-6; a = (q * q).sum(1) + 1e-9; b = -(x * q).sum(1); Rr = np.minimum(R_, dd * .98); cc = dd * dd - Rr * Rr; disc = b * b - a * cc; hit = (disc > 1e-9) & (b > 0); tt = np.where(hit, (b - np.sqrt(np.maximum(disc, 1e-9))) / a, 99); tt = np.maximum(tt, .12)
        mag = np.where(hit & (tt < 6), np.where(J < N, 2.2, 3.4) * np.exp(-tt / 2.6) / (a * tt * tt) * (2 / tt + 1 / 2.6), 0)[:, None]; f = -mag * (q - (q * b[:, None] - x * a[:, None]) / np.sqrt(np.maximum(disc, 1e-9))[:, None]); fn = np.linalg.norm(f, axis=1, keepdims=True) + 1e-9; f *= np.minimum(1, 7 / fn); near = np.maximum(0, R_ + .16 - dd); f += x / dd[:, None] * (near * 26 + (J < N) * 1.1 * np.maximum(0, 2.1 - dd))[:, None]
        op = (J < N) & hit & ((v[I] * VA[J]).sum(1) < 0); f += (np.where(op, 1.6 * np.exp(-dd / 1.6), 0)[:, None] * np.stack([d[I, 1], -d[I, 0]], 1))                      # keep right when facing somebody
        for k in (0, 1): F[:, k] += np.bincount(I, f[:, k], N)
        if len(pr): o = p[mate[pr]] - p[pr]; h = d[pr]; lat = h[:, 0] * o[:, 1] - h[:, 1] * o[:, 0]; sg = np.where(lat >= 0, 1, -1); tgt = o - np.stack([-h[:, 1], h[:, 0]], 1) * (.64 * sg)[:, None]; F[pr] += tgt * 2.6
        dc = P.at(P.d, p[:, 0], p[:, 1]); g = np.stack([P.at(P.gx, p[:, 0], p[:, 1]), P.at(P.gy, p[:, 0], p[:, 1])], 1); gn = np.linalg.norm(g, axis=1, keepdims=True) + 1e-6; g = g / gn; F += g * (np.maximum(0, .55 - dc) * 14)[:, None]
        al = (F * d).sum(1); F += d * (np.maximum(al, np.where((v * d).sum(1) < .62 * vp, 1.2, -2.2)) - al)[:, None]                     # people sidestep, they seldom brake hard
        fn = np.linalg.norm(F, axis=1, keepdims=True) + 1e-9; F *= np.minimum(1, 6 / fn); v = v + F * dt; sp = np.linalg.norm(v, axis=1, keepdims=True) + 1e-9; v *= np.minimum(1, vp[:, None] * 1.08 / sp); p = p + v * dt
        p0 = p
        for _ in range(3):                                                           # shoulders never overlap
            A[:N] = p; x = p[I2] - A[J2]; dd = np.linalg.norm(x, axis=1) + 1e-6; push = x / dd[:, None] * np.clip((np.minimum(rad[I2] + rad[J2], .9) - .03 - dd) * np.where(J2 < N, .5, 1), 0, .05)[:, None]; p = p + np.stack([np.bincount(I2, push[:, q], N) for q in (0, 1)], 1)
        v = v + (p - p0) / dt * .12
        dc = P.at(P.d, p[:, 0], p[:, 1]); p = p + g * np.clip(.24 - dc, 0, .05)[:, None]
        if t >= 0: rec[:, t] = p; dirs[:, t] = d
    # ---- quality gate: anybody who got stuck or brushes through somebody else is taken out
    keep = np.linalg.norm(np.diff(rec, axis=1), axis=2).mean(1) * 24 > .62; run = np.linalg.norm(rec[:, 24:] - rec[:, :-24], axis=2); keep &= run.min(1) > .34; clash = np.zeros((N, len(A)), int)
    for t in range(0, FR, 4): D = np.linalg.norm(rec[:, None, t] - np.vstack([rec[:, t], sx])[None], axis=2); clash += D < np.maximum(.40, (rad[:N, None] + rad[None]) * .78)
    keep &= ~_run_over(rec)
    if other is not None:
        keep &= P.at(P.hard, rec[..., 0], rec[..., 1]).min(1) > .12
        for t in range(0, FR, 4): keep &= np.linalg.norm(rec[:, None, t] - other['pos'][None, :, t, :2], axis=2).min(1) > .55
    clash[np.arange(N), np.arange(N)] = 0; clash[pr, mate[pr]] = 0; clash[:, :N][:, ~keep] = 0
    while True:
        k = np.where(keep, (clash > 0).sum(1) + 3 * (clash[:, N:] > 0).sum(1), 0); w = int(k.argmax())
        if k[w] == 0: break
        keep[w] = False; clash[:, w] = 0
    ren = np.cumsum(keep) - 1; mate = np.where((mate >= 0) & keep[mate], ren[mate], -1)[keep]; rec, dirs, var, H = rec[keep], dirs[keep], var[keep], H[keep]; N = len(rec)
    # ---- smooth paths -> heading, height, gait phase from distance walked
    ker = np.hanning(11)[1:-1]; ker /= ker.sum(); sm = lambda q: np.apply_along_axis(lambda z: np.convolve(np.r_[2 * z[0] - z[4:0:-1], z, 2 * z[-1] - z[-2:-6:-1]], ker, 'valid'), 1, q); xy = np.stack([sm(rec[..., 0]), sm(rec[..., 1])], -1)
    vel = np.gradient(xy, axis=1); sp = np.linalg.norm(vel, axis=2); slow = sm(sm(sp)) * 24 < .26; th = np.unwrap(np.arctan2(vel[..., 1], vel[..., 0]), axis=1); 
    h = vel[..., 0] * 24 * .8 + dirs[..., 0] + 1j * (vel[..., 1] * 24 * .8 + dirs[..., 1]); k2 = np.hanning(25)[1:-1]; k2 /= k2.sum(); h = np.apply_along_axis(lambda q: np.convolve(np.pad(q, 11, 'edge'), k2, 'valid'), 1, h); yaw = np.degrees(np.unwrap(np.angle(h), axis=1)) - 90
    for t in range(1, FR): yaw[:, t] = yaw[:, t - 1] + np.clip(yaw[:, t] - yaw[:, t - 1], -5, 5)                    # nobody spins on the spot
    scl = np.clip(r.normal(1, .035, N), .92, 1.08); stride = STRIDE * H / 1.75 * scl; phs = (np.cumsum(sp, 1) / stride[:, None] + r.random(N)[:, None]) * NW; idx = var[:, None] * PER + np.floor(phs).astype(int) % NW; idx = np.where(slow, var[:, None] * PER + NW + 1, idx)          # held up: stand, do not freeze mid-step
    zz = np.array([[P.gz(*q) for q in row[::6]] for row in xy]); z = np.stack([np.interp(np.arange(FR), np.arange(FR)[::6], a) for a in zz]); road = ((xy[..., 1] > -10.6) & (xy[..., 1] < -.6)) | ((xy[..., 1] > 72) & (xy[..., 1] < 98)); z = sm(np.where(road, .012, np.maximum(z, 0.)))
    pos = np.concatenate([xy, z[..., None]], 2)
    # ---- static people: slow weight shifts, quicker gestures
    f = np.arange(FR); SP, SY, SI, SV, SS = [], [], [], [], []
    for x, y, zq, yw, ps, v_ in st:
        zq = P.gz(x, y) if zq is None else zq; gest = ps != 'sit' and CAST[v_].get('alt_arms' if ps == 'alt' else 'idle_arms', {}).get('gesture'); T_ = r.uniform(1.3, 2.2) if gest else r.uniform(5, 9); q = np.sin(TAU * f / 24 / T_ + r.uniform(0, TAU)) * (.7 + .3 * np.sin(f / 24 * 1.1 + r.uniform(0, TAU)))
        SP.append(np.tile([x, y, zq], (FR, 1))); SY.append(yw + r.uniform(1, 4) * np.sin(f / 24 * TAU / r.uniform(6, 12) + r.uniform(0, TAU)) * (ps != 'sit')); SV.append(SITTERS[v_ // 2] if ps == 'sit' else v_); SS.append(np.clip(r.normal(1, .035), .93, 1.07))
        SI.append(np.full(FR, len(CAST) * PER + v_) if ps == 'sit' else v_ * PER + NW + (NI if ps == 'alt' else 0) + np.clip(np.round((q + 1) / 2 * (NI - 1)), 0, NI - 1).astype(int))
    s = np.r_[scl, SS]; girth = np.clip(r.normal(1.0, .045, len(s)), .92, 1.13)
    return dict(pos=np.concatenate([pos, np.array(SP)]), yaw=np.concatenate([yaw, np.array(SY)]), idx=np.concatenate([idx, np.array(SI)]).astype(int), var=np.r_[var, SV].astype(int), scl=np.stack([s * girth, s, s], 1), walkers=N, speed=sp * 24, plan=P, mate=np.r_[mate, np.full(len(SP), -1)])


# ================================================================= wardrobe (linear albedo)
C = dict(black=(.016, .016, .018), char=(.045, .046, .050), navy=(.016, .024, .060), grey=(.15, .155, .16), pale=(.40, .40, .39), camel=(.37, .225, .115), olive=(.095, .098, .045), cream=(.60, .53, .41), wine=(.14, .018, .026), brown=(.10, .055, .032), white=(.70, .69, .66), denim=(.065, .115, .215), indigo=(.022, .035, .075), wash=(.21, .29, .39), khaki=(.33, .265, .165), stone=(.46, .42, .35),
         red=(.50, .030, .028), yellow=(.70, .42, .035), orange=(.62, .17, .025), teal=(.02, .20, .21), pink=(.62, .20, .26), cobalt=(.030, .075, .27), green=(.03, .19, .07), mint=(.30, .50, .42), sky=(.28, .42, .58))
DARK = dict(black=20, char=15, navy=14, grey=11, brown=5, olive=6, camel=8, wine=4, pale=5, cream=4, stone=4, indigo=4); POP = dict(red=4, yellow=2, orange=2, teal=3, pink=2, cobalt=2.5, white=12, sky=5, green=2, mint=2)
def _pick(r, d): k = list(d); w = np.array([d[q] for q in k], float); return np.array(C[k[r.choice(len(k), p=w / w.sum())]]) * r.uniform(.8, 1.22)
def wardrobe(var, seed='wardrobe'):
    r = rng(seed); out = {k: [] for k in ('c_out', 'c_in', 'c_bot', 'c_shoe', 'c_hair', 'c_skin', 'c_acc')}; skins = np.array([(.58, .36, .25), (.50, .30, .20), (.42, .235, .145), (.32, .165, .095), (.20, .095, .052), (.105, .050, .030), (.065, .032, .021)]); hairs = np.array([(.010, .008, .007), (.018, .011, .008), (.045, .023, .012), (.10, .050, .022), (.30, .18, .07), (.16, .045, .015), (.33, .33, .32)])
    for v in var:
        V = CAST[v]; t = V['top']; light = {'tee': .36, 'dress': .38, 'puffer': .14, 'hoodie': .12, 'sweater': .15, 'jacket': .06}.get(t, .03); o = _pick(r, POP) if r.random() < light else _pick(r, DARK)
        if v == 12: o = _pick(r, POP) if r.random() < .6 else _pick(r, DARK)
        bt = _pick(r, dict(indigo=8, denim=8, black=6, wash=3, char=3)) if V.get('legs') == 'jeans' else (_pick(r, dict(black=10, char=6, navy=4, wine=1)) if V.get('legs') in ('slim', 'tights') else _pick(r, dict(char=8, navy=6, black=6, khaki=5, grey=5, stone=3, olive=2, brown=2)))
        if t == 'blazer' and V['f'] == 0 and r.random() < .7: o = bt * r.uniform(.95, 1.05)                          # matching suit
        sk = skins[r.choice(7, p=[.20, .22, .17, .14, .11, .09, .07])] * r.uniform(.9, 1.1); dark = sk[0] < .25; h = hairs[r.choice(7, p=[.75, .2, .03, 0, 0, 0, .02] if dark else [.20, .20, .22, .15, .12, .04, .07])] if v != 11 else hairs[6]
        for k, c in (('c_out', o), ('c_in', _pick(r, dict(white=10, pale=4, sky=3, black=3, char=2, cream=3))), ('c_bot', bt), ('c_shoe', _pick(r, dict(white=5, pale=2, black=8, brown=4, char=3, camel=1) if V.get('sole') == 'ppl_sole_white' else dict(black=10, brown=6, char=3, camel=1))), ('c_hair', h), ('c_skin', sk), ('c_acc', _pick(r, DARK if V.get('hat') in ('beanie', 'flat') and r.random() < .75 else {**DARK, **{k: .7 * q for k, q in POP.items()}}))): out[k].append((*np.clip(c, .01, .80), 1))
    return {k: np.array(q, np.float32) for k, q in out.items()}


# ================================================================= baked-table point cloud
def table_cloud(name, meshes, pos, rot, idx, coll, scl=None, colors=None):
    """pos [N,FR,3], rot [N,FR,3] euler degrees (unwrapped), idx [N,FR] mesh index, scl [N,3]. One object; sub-frame exact transforms, mesh index held over the shutter."""
    N = len(pos); lib = collection('_lib_' + name, hide=True)
    for i, m in enumerate(meshes): lib.objects.link(bpy.data.objects.new(f'{name}_{i:04d}', m))
    tb = bpy.data.meshes.new(name + '_table'); tb.vertices.add(N * FR); tb.vertices.foreach_set('co', pos.astype(np.float32).ravel()); tb.attributes.new('rot', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.radians(rot).astype(np.float32).ravel()); tb.attributes.new('idx', 'INT', 'POINT').data.foreach_set('value', idx.astype(np.int32).ravel())
    to = bpy.data.objects.new(name + '_table', tb); collection('_lib_' + name + '_table', hide=True).objects.link(to)
    me = bpy.data.meshes.new(name); me.vertices.add(N); me.vertices.foreach_set('co', pos[:, 120].astype(np.float32).ravel()); me.attributes.new('scl', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', (np.ones((N, 3)) if scl is None else scl).astype(np.float32).ravel())
    for k, c in (colors or {}).items(): me.attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel())
    o = bpy.data.objects.new(name, me); coll.objects.link(o); g = bpy.data.node_groups.new('table_' + name, 'GeometryNodeTree'); o.modifiers.new('table', 'NODES').node_group = g; Nn, L = g.nodes, g.links.new
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); gi, go = Nn.new('NodeGroupInput'), Nn.new('NodeGroupOutput')
    def ma(op, a, b=None, c=None):
        n = Nn.new('ShaderNodeMath'); n.operation = op
        for s, v in zip(n.inputs, (a, b, c)):
            if v is not None: L(v, s) if hasattr(v, 'is_output') else setattr(s, 'default_value', v)
        return n.outputs[0]
    info = Nn.new('GeometryNodeObjectInfo'); info.transform_space = 'ORIGINAL'; info.inputs['Object'].default_value = to; G_ = info.outputs['Geometry']; fr = Nn.new('GeometryNodeInputSceneTime').outputs['Frame']; fr = ma('MAXIMUM', ma('MINIMUM', fr, FR - 1.001), 0.0); f0 = ma('FLOOR', fr); ft = ma('FRACT', fr)
    base = ma('MULTIPLY', Nn.new('GeometryNodeInputIndex').outputs[0], float(FR)); i0 = ma('ADD', base, f0); i1 = ma('ADD', i0, 1.0); ir = ma('ADD', base, ma('FLOOR', ma('ADD', fr, .5)))
    def attr(nm, t): a = Nn.new('GeometryNodeInputNamedAttribute'); a.data_type = t; a.inputs['Name'].default_value = nm; return a.outputs['Attribute']
    def samp(v, t, i): n = Nn.new('GeometryNodeSampleIndex'); n.data_type = t; n.domain = 'POINT'; L(G_, n.inputs['Geometry']); L(v, n.inputs['Value']); L(i, n.inputs['Index']); return n.outputs[0]
    def lerp(v): n = Nn.new('ShaderNodeMix'); n.data_type = 'VECTOR'; s = [q for q in n.inputs if q.enabled]; L(ft, s[0]); L(samp(v, 'FLOAT_VECTOR', i0), s[1]); L(samp(v, 'FLOAT_VECTOR', i1), s[2]); return next(q for q in n.outputs if q.enabled)
    mp = Nn.new('GeometryNodeMeshToPoints'); sp = Nn.new('GeometryNodeSetPosition'); io = Nn.new('GeometryNodeInstanceOnPoints'); ci = Nn.new('GeometryNodeCollectionInfo'); ci.inputs['Collection'].default_value = lib; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True; e = Nn.new('FunctionNodeEulerToRotation')
    L(gi.outputs[0], mp.inputs['Mesh']); L(mp.outputs['Points'], sp.inputs['Geometry']); L(lerp(Nn.new('GeometryNodeInputPosition').outputs[0]), sp.inputs['Position']); L(sp.outputs[0], io.inputs['Points']); L(ci.outputs[0], io.inputs['Instance']); io.inputs['Pick Instance'].default_value = True
    L(samp(attr('idx', 'INT'), 'INT', ir), io.inputs['Instance Index']); L(lerp(attr('rot', 'FLOAT_VECTOR')), e.inputs[0]); L(e.outputs[0], io.inputs['Rotation']); L(attr('scl', 'FLOAT_VECTOR'), io.inputs['Scale']); L(io.outputs[0], go.inputs[0]); return o


def crowd(coll, seed='crowd', n=1.0):
    D = simulate(seed, n); P = Plan(LANE_X0, LANE_W, LANE, False, D['plan'].street); E = simulate(seed + '_lane', n, P, _lane_statics, LANE_ZONES, 19, D)
    pos, yaw, idx, scl = (np.concatenate([D[k], E[k]]) for k in ('pos', 'yaw', 'idx', 'scl')); ca, cb = wardrobe(D['var']), wardrobe(E['var'], 'wardrobe_lane'); N = len(pos); rot = np.zeros((N, FR, 3)); rot[..., 2] = yaw
    print(f"[people] {N} people, {D['walkers'] + E['walkers']} walking; pedestrian street {len(E['pos'])}, {E['walkers']} walking")
    return table_cloud('crowd', library(), pos, rot, idx, coll, scl, {k: np.concatenate([ca[k], cb[k]]) for k in ca})


# ================================================================= birds
def bird_mesh(kind, i):
    """i = 0..7 wing beat, 8 = glide. Faces +Y."""
    gull = kind == 'gull'; b = MB('bird' + kind); L_, half, ch = (.44, .56, .15) if gull else (.33, .33, .115); bm, wm, tm = ('bird_white', 'bird_grey', 'bird_white') if gull else ('bird_grey', 'bird_grey', 'bird_dark'); ph = TAU * i / 8
    y = np.array([-.50, -.40, -.22, 0, .20, .33, .40, .47, .53]) * L_; w = np.array([.02, .07, .13, .165, .135, .070, .092, .070, .015]) * L_; bob = -.02 * math.sin(ph) * (i < 8); zc = np.array([.02, .01, 0, 0, .01, .035, .05, .05, .045]) * L_ + bob
    limb(b, np.stack([0 * y, y, zc], 1), w, w * .92, 10, bm, rnd=.5); [b.cyl((e * .070 * L_, .425 * L_, .065 * L_ + bob), (e * .094 * L_, .43 * L_, .068 * L_ + bob), .016 * L_, 'bird_dark', 6) for e in (-1, 1)]; b.cyl((0, .515 * L_, .045 * L_ + bob), (0, .60 * L_, .030 * L_ + bob), .012 * L_ * 1.6, 'bird_beak', 6, .002)
    t = np.linspace(-1, 1, 7); s = np.sin(t * .42); c = np.cos(t * .42); A = np.stack([.05 * L_ * t, np.full(7, -.40 * L_), np.full(7, bob)], 1); B = np.stack([.44 * L_ * s, -.40 * L_ - .34 * L_ * c, np.full(7, bob + .004)], 1); k = np.arange(6); F_ = np.stack([k + 1, k, k + 7, k + 8], 1); V_ = np.vstack([A, B]); b.add(V_, F_, tm, None, .5); b.add(V_ - [0, 0, .003], F_[:, ::-1], tm, None, .5)
    a1, a2 = (math.radians(38) * math.sin(ph) + .16, math.radians(34) * math.sin(ph - 1.1) + .02) if i < 8 else (.20, -.06); fold = .25 * max(0, math.cos(ph)) if i < 8 else .10          # wrists fold on the upstroke
    for sd in (-1, 1):
        sp = np.array([.0, .16, .34, .48, .62, .76, .88, 1.0]); lead = np.array([.30, .38, .50, .52, .40, .22, .02, -.22]) * ch * 2 - fold * np.maximum(0, sp - .48) * half; cho = np.array([1.5, 1.45, 1.32, 1.22, 1.10, .90, .62, .16]) * ch; x = np.where(sp < .48, sp * np.cos(a1), .48 * np.cos(a1) + (sp - .48) * np.cos(a1 + a2)) * half * (1 - fold * .3); z = np.where(sp < .48, sp * np.sin(a1), .48 * np.sin(a1) + (sp - .48) * np.sin(a1 + a2)) * half + .10 * L_ * .5 + bob
        rows = [np.stack([sd * (x + .02), lead - cho * u + .1 * L_, z + .014 * math.sin(math.pi * min(1, u * 1.6)) - .012 * u], 1) for u in (0, .3, .65, 1)]; rows[3][3::1, 1] += np.tile([.0, .018], 3)[:5] * ch * 4 * .5; V_ = np.vstack(rows); n = 8; k = (np.arange(3)[:, None] * n + np.arange(7)).ravel(); F_ = np.stack([k, k + n, k + n + 1, k + 1], 1); F_ = F_ if sd > 0 else F_[:, ::-1]; r_ = np.repeat(.3, 1)
        b.add(V_, F_, wm, None, .5, True); b.add(V_ - [0, 0, .004], F_[:, ::-1], bm if gull else wm, None, .4, True)
        for q in range(4): u0 = np.array([x[6 - q // 2], 0, z[6 - q // 2]]); tip = np.array([sd * (x[7] + .02 - q * .035 * half), lead[7] + .1 * L_ - cho[7] * .5 - q * .10 * ch * 2 - .03, z[7] - .002 * q]); rt = np.array([sd * (x[5] + .02), lead[5] + .1 * L_ - cho[5] * (.35 + .18 * q), z[5] + .002]); d = np.array([0, .10 * ch, 0]); Q = [rt - d, rt + d, tip + d * .7, tip - d * .4]; b.add(Q, [[0, 1, 2, 3], [3, 2, 1, 0]], 'bird_dark', None, .5)           # dark primaries
    return b.mesh(f'{kind}_{i}')


def flock(P, n, speed, spread, seed, beat, loop=False):
    """Curve through P flown at `speed`; every bird keeps its own slowly drifting place in the flock and banks into turns. -> pos, rot, idx"""
    r = rng(seed); P = np.array(P, float); Q = P if not loop else np.vstack([P, P, P[:3]]); pts = []
    for k in range(1, len(Q) - 2): t = np.linspace(0, 1, 40, endpoint=False)[:, None]; a, b, c, d = Q[k - 1:k + 3]; pts.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    K = np.vstack(pts); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]; f = np.arange(-6, FR + 6) / 24; off = []
    while len(off) < n:
        o = r.normal(0, 1, 3)
        if np.linalg.norm(o) < 2.1 and all(np.linalg.norm((o - q) * spread) > 1.15 for q in off): off.append(o)
    pos = np.zeros((n, len(f), 3)); at = lambda u: np.stack([np.interp(u, s, K[:, i]) for i in range(3)], -1)
    for i, o in enumerate(off):
        u = (speed * f + o[1] * spread[1] + 14 + .9 * np.sin(f * r.uniform(.5, 1.1) + r.uniform(0, 6))); c = at(u); d = at(u + 1.5) - at(u - 1.5); d /= np.linalg.norm(d, axis=1, keepdims=True); lat = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1)
        wl, wz = r.uniform(.35, .9, 2); pos[i] = c + lat * (o[0] * spread[0] + 1.1 * np.sin(f * wl * 2 + r.uniform(0, 6)))[:, None] + np.array([0, 0, 1.]) * (o[2] * spread[2] + .8 * np.sin(f * wz * 2 + r.uniform(0, 6)))[:, None]
    ker = np.ones(5) / 5; pos = np.apply_along_axis(lambda q: np.convolve(np.pad(q, 2, 'edge'), ker, 'valid'), 1, pos); v = np.gradient(pos, 1 / 24, axis=1); a = np.gradient(v, 1 / 24, axis=1); yaw = np.unwrap(np.arctan2(v[..., 1], v[..., 0]), axis=1); sp = np.linalg.norm(v[..., :2], axis=2); lat = (-v[..., 1] * a[..., 0] + v[..., 0] * a[..., 1]) / (sp + 1e-6)
    bank = -np.degrees(np.arctan(lat / 9.8 * 1.4)); bank = np.apply_along_axis(lambda q: np.convolve(np.pad(q, 7, 'edge'), np.ones(15) / 15, 'valid'), 1, np.clip(bank, -48, 48)); pit = np.degrees(np.arctan2(v[..., 2], sp)) + 5; g = np.arange(len(f))
    idx = np.zeros((n, len(f)), int)
    for i in range(n):
        gl = np.sin(f * r.uniform(1.0, 1.9) + r.uniform(0, 6)) + .5 * np.sin(f * 2.7 + r.uniform(0, 6)) > r.uniform(.1, .7) if r.random() < .9 else g < 0; w = (g * beat + r.integers(0, 8)).astype(int) % 8; hold = False
        for k in g:                                                                  # leave or enter the glide only when the wings are level
            if hold != bool(gl[k]) and (w[k] in (0, 4, 7, 3)): hold = bool(gl[k])
            idx[i, k] = 8 if hold else w[k]
    return pos[:, 6:-6], np.stack([pit, bank, np.degrees(yaw) - 90], -1)[:, 6:-6], idx[:, 6:-6]


GULL_PATH = [(-44, -176, 124), (-36, -150, 116), (-28, -126, 108.5), (-17, -104, 101), (-5, -82, 92), (3, -56, 80), (-2, -28, 69), (-12, -4, 62), (-14, 20, 58)]
PIGEON_PATH = [(-16 + 21 * math.cos(q), -38 + 23 * math.sin(q), 55 + 6 * math.sin(q * 1.0 + .8)) for q in np.linspace(.3, .3 + TAU, 13)[:-1]]
def birds(coll, seed='birds'):
    a = flock(GULL_PATH, 30, 9.2, np.array([3.4, 5.5, 2.0]), seed + 'g', 1.0); table_cloud('gulls', [bird_mesh('gull', i) for i in range(9)], *a, coll, np.repeat(rng('gs').uniform(.88, 1.1, (30, 1)), 3, 1))
    a = flock(PIGEON_PATH, 38, 13.2, np.array([2.8, 4.6, 1.7]), seed + 'p', 2.0, True); table_cloud('pigeons', [bird_mesh('pigeon', i) for i in range(9)], *a, coll, np.repeat(rng('ps').uniform(.9, 1.1, (38, 1)), 3, 1))


# ================================================================= paper
def paper(coll, seed='paper'):
    """Sheets, a newspaper page, a thin bag and leaves carried along the street: long low hops, tumbling fastest in the air."""
    ms = []; r = rng(seed)
    for k, (mt, w, h, cu) in enumerate((('litter_paper', .21, .29, .05), ('litter_news', .38, .55, .13), ('litter_bag', .30, .36, .12), ('litter_leaf', .07, .10, .02), ('litter_news', .56, .38, .16))):
        b = MB(mt); q = r.uniform(0, 6, 3); b.grid((-w / 2, -h / 2, 0), (w, 0, 0), (0, h, 0), 7, 8, mt, lambda u, v, q=q, cu=cu: np.stack([0 * u, 0 * u, cu * (np.sin(3 * u + q[0]) * .6 + np.sin(4 * v + 2 * u + q[1]) * .5 + .25 * np.sin(9 * v - 7 * u + q[2]))], 1)); ms.append(b.mesh(f'{mt}_{k}'))
    sp = [(-19, -30), (-21, -62), (-16.4, -75), (-8, -44), (-1, -33), (5, -58), (-5, -70), (-41, -57), (-37, -64), (8.8, -30), (-9, -15), (2, -6), (-26, -5), (-4, 20), (3, 34), (-7, 8), (-20, -50), (-29, -13)]; f = np.arange(FR) / 24; pos, rot, idx = [], [], []
    for i, (x, y) in enumerate(sp):
        wv = r.uniform(.5, 1.5); a = r.normal(-.9, .35); T_ = r.uniform(1.6, 3.2); o = r.uniform(0, 1); u = f / T_ + o; hop = np.abs(np.sin(np.pi * u)) ** .8; hi = np.array([r.uniform(.12, 1.5) if i % 3 else r.uniform(1.2, 3.8) for _ in range(12)])[np.floor(u).astype(int) % 12]; z = .05 + hi * hop; go = np.cumsum(.35 + .9 * hop) / 24 * wv
        g0 = .15 if not (-14.4 < x < 10.3) else .0; z = np.convolve(np.pad(z, 3, 'edge'), np.ones(7) / 7, 'valid') + (.47 if -49 < x < -33 and y > -51 else g0); pos.append(np.stack([x + go * math.cos(a) + .35 * np.sin(f * 1.3 + o * 9), y + go * math.sin(a) + .3 * np.sin(f * .9 + o * 5), z], 1)); tw = np.cumsum(hop) / 24
        rot.append(np.stack([tw * r.uniform(60, 300) + r.uniform(0, 360), tw * r.uniform(40, 220) + 20 * np.sin(f * 3 + o), tw * r.uniform(-120, 120) + r.uniform(0, 360)], 1)); idx.append(np.full(FR, [0, 3, 1, 3, 0, 2, 4, 3][i % 8]))
    table_cloud('paper', ms, np.array(pos), np.array(rot), np.array(idx), coll)


# ================================================================= entry points
def _sheet(kind, c):
    """Contact sheet for inspection (PEOPLE_SHEET)."""
    W = wardrobe(range(len(CAST))); n = len(CAST)
    if kind == '3': [place(bird_mesh(k, i), T(i * 1.4, j * 1.3, 1), c) for j, k in enumerate(('gull', 'pigeon')) for i in range(9)]; MB().box((-2, -2, -.1), (14, 4, 0), 'concrete_sidewalk').obj('fl', c); return
    poses = [('walk', k) for k in (0, 3, 7, 12)] if kind == '1' else [('idle', 2), ('alt', 1), ('sit', 0), ('sit', 1)]
    ms = []; xs = []; w = []; vs = []
    for v in range(n):
        for j, (k, i) in enumerate(poses):
            if k == 'sit' and v not in SITTERS: continue
            w.append(len(ms)); ms.append(person(v, k, i)); xs.append((v % 8 * 1.5, -(v // 8) * 7.2 - j * 1.8, 0)); vs.append(v)
    q = np.zeros((len(xs), FR, 3)); p = np.repeat(np.array(xs, float)[:, None], FR, 1); q[..., 2] = 180; table_cloud('crowd', ms, p, q, np.repeat(np.array(w)[:, None], FR, 1), c, None, {k: a[vs] for k, a in W.items()}); MB().box((-3, -18, -.1), (14, 4, 0), 'concrete_sidewalk').obj('floor', c)


def build():
    c = collection('people'); s = os.environ.get('PEOPLE_SHEET')
    if s: return _sheet(s, c)
    if os.environ.get('PEOPLE_BLUR'): bpy.context.scene.render.use_motion_blur = True; bpy.context.scene.render.motion_blur_shutter = .5
    crowd(c); birds(c); paper(c)
