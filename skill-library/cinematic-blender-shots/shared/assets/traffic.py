"""TRAFFIC: animates the vehicles of assets/vehicles.py for frames 0..241 (24 fps).

How it works   Every vehicle follows a smooth path (lane, lane change or turn) with the Intelligent Driver Model: it looks along its own path, finds
the first body in the way (any vehicle, parked or moving, its width included) and keeps a safe gap. 1.5 s pre-roll. Poses come from the two axles riding on the
path, so the body cuts corners the way a real one does and the front wheels steer. Pitch and roll are a damped spring driven by the accelerations.
Measured from the reference (tracking cars between refs/graded_start, ungraded, graded_end): the avenue is TWO-WAY. x < -5 comes toward camera (-Y), x > -4.5 goes away (+Y).
CAST gives every car its place at frame 120 (t_ref 4.0), read off refs/ungraded.png; placement() lists how far each one is from it.

Signals       cross street A (y -10.6..-0.6, one-way toward +X): red the whole shot, avenue green. One taxi leaves the queue at frame ~105 and turns right on red, frames ~200-241+.
              cross street B (y 72..98, two-way): avenue closes at frame RED_B-20 (amber), red from RED_B; street B moves from GREEN_B.
Public        build(), poses() -> dict(x, y, yaw, v, a ...)[vehicle, frame], footprints(frame) -> [(x, y, yaw, length, width, speed)] (for the people module),
              check(margin) -> list of overlaps (empty = clean), placement()"""
import math, numpy as np, sys
from lib.core import rng
FPS, F0, F1, PRE, REF = 24, 0, 241, 36, 120
RED_B, GREEN_B = 92, 118
LINE_NB_B, LINE_SB_B, LINE_A = 66.4, 97.7, -23.5
DIM = dict(sedan=(5.06, 1.92, 1.46, -1.36), taxi=(5.06, 1.92, 1.46, -1.36), hatch=(4.28, 1.84, 1.22, -1.28), suv=(4.90, 1.96, 1.45, -1.36), taxi_suv=(4.90, 1.96, 1.45, -1.36), minivan=(5.18, 2.0, 1.55, -1.5), police=(4.96, 1.96, 1.45, -1.36), pickup=(6.02, 2.08, 1.92, -1.75),
           van=(5.98, 2.08, 1.95, -1.55), box=(7.95, 2.50, 2.97, -2.15), cargo=(11.3, 2.64, 4.67, -3.4), bus=(12.9, 2.62, 3.55, -2.75), school=(11.9, 2.52, 4.72, -3.1), moto=(2.1, .85, .72, -.70), cycle=(1.75, .64, .52, -.50))

# ================================================================= paths
class Path:
    def __init__(self, P):
        P = np.array(P, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; k = np.arange(0, s[-1], .25); self.s = k; self.x = np.interp(k, s, P[:, 0]); self.y = np.interp(k, s, P[:, 1]); self.n = len(k)
    def at(self, s):
        q = np.clip(np.asarray(s, float) / .25, 0, self.n - 1.001); i = q.astype(int); t = q - i; return self.x[i] * (1 - t) + self.x[i + 1] * t, self.y[i] * (1 - t) + self.y[i + 1] * t
    def s_at(self, x=None, y=None): d = self.y - y if y is not None else self.x - x; return self.s[np.abs(d).argmin()]
def _ss(t): t = np.clip(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10)             # minimum-jerk lateral move
def lane(pts, rev=False, a=-330, b=400):
    """along the avenue: pts [(y0, x_before, y1, x_after), ...] lane moves; constant in between"""
    y = np.arange(a, b, .25); x = np.full(len(y), pts[0][1], float)
    for y0, xa, y1, xb in pts: x = np.where(y > y0, xa + (xb - xa) * _ss((y - y0) / (y1 - y0)), x)
    P = np.stack([x, y], 1); return Path(P[::-1] if rev else P)
def street(y, rev=False, a=-190, b=160): x = np.arange(a, b, .25); P = np.stack([x, np.full(len(x), float(y))], 1); return Path(P[::-1] if rev else P)
def turn(legs, rad):
    """polyline with clothoid-like rounded corners (quintic blend of the heading)"""
    P = np.array(legs, float); out = [P[0]]
    for k in range(1, len(P) - 1):
        u, w = P[k] - P[k-1], P[k+1] - P[k]; u, w = u / np.hypot(*u), w / np.hypot(*w); h0, h1 = math.atan2(u[1], u[0]), math.atan2(w[1], w[0]); dh = (h1 - h0 + math.pi) % (2 * math.pi) - math.pi; n = 120; t = np.linspace(0, 1, n + 1); h = h0 + dh * (3*t**2 - 2*t**3)
        d = np.stack([np.cos(h), np.sin(h)], 1); C = np.vstack([[0, 0], np.cumsum((d[1:] + d[:-1]) / 2, 0)]) / n; A = np.stack([u, w], 1); c = np.linalg.solve(A, C[-1]); L = rad / c.mean(); out += list(P[k] - u * c[0] * L + C * L)
    return Path(out + [P[-1]])
PATHS = dict(
    N1=lane([(-22, -2.45, 12, -3.6), (72, -3.6, 100, -3.8)]), N2=lane([(-22, 1.55, 12, .25), (72, .25, 104, .9)]), N3=lane([(-17, 1.55, 13, 4.65), (72, 4.65, 102, 4.1)]),
    N12=lane([(-70, -2.45, -38, 1.55), (-22, 1.55, 12, .25), (72, .25, 104, .9)]), N21=lane([(10, .25, 42, -3.6), (72, -3.6, 100, -3.8)]), NR=turn([(1.55, -330), (1.55, -8.9), (160, -8.9)], 8.5),
    NP=turn([(8.6, -29.1), (4.05, -25.61), (4.75, -8), (4.65, 13), (4.65, 72), (4.1, 102), (4.1, 400)], 4.5),             # pulls out of an angle space
    S1=lane([(-22, -10.6, 0, -10.75), (72, -10.75, 98, -11.1)], True), S2=lane([(-24, -6.6, 6, -7.35), (72, -7.35, 98, -7.6)], True), S21=lane([(-62, -10.6, -30, -6.6), (-24, -6.6, 6, -7.35), (72, -7.35, 98, -7.6)], True),
    CN=lane([(-24, -4.55, 8, -5.5)]), CR=lane([(-26, 3.15, 4, 6.75), (70, 6.75, 100, 6.8)]),
    A1=street(-2.45), A2=street(-5.55), A3=street(-8.7), AR=turn([(-190, -8.7), (-10.6, -8.7), (-10.6, -330)], 5.6),
    E1=street(76.4), E2=street(81.5), W1=street(88.1, True), W2=street(93.0, True), BR=turn([(-190, 76.4), (-10.75, 76.4), (-10.75, 0), (-10.6, -22), (-10.6, -330)], 5.2))

# ================================================================= cast:  (path, kind, variant, colour, position along y (avenue) or x (streets) at REF, free speed, options)
WH, PE, SI, GR, CH, BK, RE, BL, NV, BG, GN = (.74, .74, .72), (.62, .60, .55), (.48, .49, .50), (.20, .21, .22), (.040, .043, .048), (.0045, .0045, .0055), (.37, .012, .009), (.014, .046, .17), (.012, .022, .06), (.36, .30, .22), (.02, .07, .045)
YE, OR = (.76, .285, .003), (.74, .185, .003)           # cab yellow, sun-faded orange cab
METAL = {PE: .3, SI: .9, GR: .8, CH: .7, BK: .25, BL: .6, NV: .6, BG: .8, GN: .5}
CAST = [
    # away from camera, left lane
    ('N1', 'sedan', 0, SI, 214, 9.5), ('N1', 'taxi', 3, YE, 199, 9.4), ('N1', 'suv', 0, WH, 184, 9.2), ('N1', 'van', 2, WH, 168, 9), ('N1', 'suv', 1, WH, 151, 8.8), ('N1', 'taxi', 2, OR, 137.5, 8.6), ('N1', 'taxi_suv', 1, OR, 129, 8.6), ('N1', 'van', 0, WH, 111.7, 8.8),
    ('N1', 'van', 2, WH, 62.2, 8.6), ('N1', 'taxi_suv', 0, OR, 43.5, 8.8), ('N1', 'taxi', 0, OR, 33.2, 8.8), ('N1', 'minivan', 0, WH, 19.6, 9), ('N1', 'taxi_suv', 2, OR, -2, 9), ('N1', 'taxi', 1, OR, -14.5, 9), ('N1', 'taxi', 4, YE, -33, 8.8), ('N1', 'van', 1, WH, -47.5, 8.8),
    ('N1', 'bus', 0, WH, -67, 8.2), ('N1', 'sedan', 1, BK, -84, 8.8), ('N12', 'hatch', 0, BL, -95, 9), ('N1', 'taxi_suv', 3, YE, -108, 9), ('N1', 'box', 1, WH, -122, 8.6), ('N1', 'sedan', 2, GR, -137, 9),
    # middle lane
    ('N2', 'taxi', 1, YE, 205, 9.5), ('N2', 'suv', 2, BK, 190, 9.3), ('N2', 'sedan', 0, WH, 172, 9.2), ('N2', 'taxi_suv', 3, OR, 156, 9), ('N2', 'suv', 0, WH, 143.3, 8.8), ('N2', 'taxi_suv', 0, OR, 125.5, 8.8), ('N2', 'taxi', 4, OR, 114.5, 9), ('N2', 'taxi', 3, OR, 95.6, 9.3),
    ('N2', 'hatch', 1, GR, 55, 8.8), ('N2', 'van', 0, WH, 12.7, 9), ('N2', 'sedan', 1, WH, 2.4, 9), ('N2', 'sedan', 0, WH, -13.5, 9), ('N2', 'moto', 0, RE, -60, 9.2), ('N2', 'taxi_suv', 1, OR, -41.6, 8.8), ('N2', 'taxi', 2, YE, -51.6, 8.8), ('N3', 'sedan', 2, SI, -68, 9), ('N2', 'taxi', 0, YE, -82, 9),
    ('N3', 'suv', 2, WH, -94, 9), ('N2', 'police', 0, WH, -107, 9), ('N3', 'taxi', 3, YE, -121, 9), ('N2', 'minivan', 0, CH, -134, 9),
    # right lane north of street A
    ('N3', 'school', 0, (.76, .24, .004), 43, 8.2), ('NP', 'sedan', 2, RE, 1.6, 8.8, dict(go=-14, init=-27.4, ind=1)), ('N3', 'pickup', 0, NV, 118, 8.8), ('N3', 'suv', 1, BK, 150, 9), ('N3', 'box', 2, WH, 182, 9), ('NR', 'sedan', 1, NV, -27.5, 8.8, dict(vt=5.2, ind=2)),
    # toward camera, kerb lane
    ('S1', 'van', 1, WH, 212, 8.5), ('S1', 'sedan', 2, BG, 198, 8.5), ('S1', 'taxi_suv', 2, YE, 181, 8.5), ('S1', 'suv', 2, CH, 166, 8.3), ('S1', 'sedan', 0, WH, 149.7, 8.2), ('S1', 'suv', 0, WH, 123.2, 8), ('S1', 'minivan', 0, RE, 109.5, 8), ('S1', 'suv', 1, WH, 100.7, 8), ('S1', 'van', 2, WH, 79.5, 7.5),
    ('S1', 'sedan', 1, WH, 68, 6.2), ('S1', 'suv', 1, RE, 56.2, 5.5), ('S1', 'sedan', 0, WH, 48.2, 5.4), ('S1', 'sedan', 1, BK, 27, 6.8), ('S1', 'sedan', 2, WH, 7.5, 7.4), ('S1', 'van', 0, WH, -44, 8.4), ('S1', 'taxi', 4, OR, -65.6, 8.6), ('S1', 'sedan', 0, GR, -86, 8.8), ('S1', 'suv', 2, WH, -103, 8.8), ('S1', 'taxi', 2, YE, -121, 9),
    # toward camera, inner lane
    ('S2', 'taxi', 0, YE, 218, 8.6), ('S2', 'box', 0, WH, 196, 8.2), ('S2', 'sedan', 1, GR, 176, 8.4), ('S2', 'taxi_suv', 0, YE, 141, 8.2), ('S2', 'hatch', 0, WH, 116, 8), ('S2', 'cargo', 0, OR, 48, 7.2), ('S21', 'suv', 0, GR, 20, 7.6), ('S2', 'sedan', 2, BL, -26, 8.2), ('S2', 'taxi_suv', 3, YE, -88, 8.6), ('S2', 'van', 1, SI, -108, 8.8), ('S2', 'sedan', 0, BK, -126, 9),
    # bicycles filter between the lanes
    ('CN', 'cycle', 0, RE, -24, 5.2, dict(thin=1)), ('CN', 'cycle', 1, BK, 74, 5.8, dict(thin=1)), ('CR', 'cycle', 2, BL, -48, 5.0, dict(thin=1)), ('CR', 'cycle', 3, WH, 22, 5.6, dict(thin=1)), ('CN', 'cycle', 2, GN, -92, 6.2, dict(thin=1)),
    # cross street A: the queue, creeping up to the line
    ('A1', 'van', 1, WH, -31, 1.2, dict(stop=LINE_A)), ('A1', 'sedan', 0, BK, -41.5, 1.1, dict(stop=LINE_A)), ('A1', 'taxi', 1, YE, -52, 1.2, dict(stop=LINE_A)), ('A2', 'van', 0, WH, -30, 1.0, dict(stop=LINE_A)), ('A2', 'sedan', 1, WH, -39.5, 1.2, dict(stop=LINE_A)), ('A2', 'sedan', 2, WH, -50.4, 1.3, dict(stop=LINE_A)),
    ('AR', 'taxi', 4, YE, -31.5, 5.2, dict(ax='x', vt=3.6, go=98, ind=2)), ('A3', 'taxi_suv', 2, OR, -42.6, 1.2, dict(stop=LINE_A - .6)), ('A3', 'sedan', 0, WH, -51.2, 1.2, dict(stop=LINE_A - .6)), ('A2', 'suv', 2, GR, -61, 1.4, dict(stop=LINE_A)), ('A3', 'pickup', 1, RE, -62, 1.4, dict(stop=LINE_A)), ('A1', 'minivan', 0, GR, -64, 1.4, dict(stop=LINE_A)),
    ('A2', 'taxi_suv', 1, OR, 17, 3, dict(stop=60, go=58)), ('A3', 'suv', 1, WH, 30, 3, dict(stop=60, go=36)), ('A1', 'sedan', 1, SI, 22, 3, dict(stop=60, go=44)), ('A2', 'box', 2, WH, 29, 3, dict(stop=60, go=40)),
    # cross street B
    ('E2', 'bus', 1, WH, -50.6, 7.5, dict(line=-21.2)), ('E1', 'suv', 0, BK, -24.2, 7.5, dict(line=-21.2)), ('BR', 'taxi', 3, YE, -31.5, 6, dict(line=-21.2, ax='x', vt=3.6, ind=2)), ('E2', 'sedan', 2, WH, -24.0, 7.5, dict(line=-21.2)), ('E2', 'taxi_suv', 3, OR, -32.5, 7.5, dict(line=-21.2)), ('E1', 'sedan', 1, SI, -40, 7.5, dict(line=-21.2)), ('E1', 'van', 2, WH, -49, 7.5, dict(line=-21.2)), ('E2', 'sedan', 0, GR, -64, 7.5, dict(line=-21.2)),
    ('E2', 'sedan', 1, WH, 8.6, 6, dict(go=114)), ('E2', 'suv', 0, CH, 17, 6, dict(go=107)), ('E2', 'taxi', 0, YE, 25, 6, dict(go=100)),
    ('W1', 'sedan', 0, WH, -15.4, 4, dict(go=128)), ('W1', 'taxi_suv', 1, OR, -45, 4.5, dict(go=112)), ('W1', 'taxi', 2, OR, -52.5, 4.5, dict(go=106)), ('W1', 'hatch', 0, WH, -37, 4.2, dict(go=117)), ('W1', 'minivan', 0, BG, -24.5, 4, dict(go=122)), ('W1', 'sedan', 2, BK, -62, 5, dict(go=100)),
    ('W2', 'bus', 0, WH, -43.5, 4.5, dict(go=112)), ('W2', 'sedan', 1, WH, -18.6, 4, dict(go=127)), ('W2', 'suv', 2, SI, -29, 4.2, dict(go=120)), ('W2', 'van', 0, WH, -55, 4.6, dict(go=106)), ('W2', 'taxi', 1, OR, -63, 5, dict(go=100)),
    ('W1', 'box', 1, WH, 17.5, 7, dict(line=13.0)), ('W2', 'taxi_suv', 0, YE, 16.2, 7, dict(line=13.0)), ('W1', 'suv', 1, BK, 26, 7, dict(line=13.0)), ('W2', 'sedan', 2, NV, 24, 7, dict(line=13.0)), ('W1', 'taxi', 4, YE, 34, 7, dict(line=13.0)), ('W2', 'minivan', 0, WH, 32, 7, dict(line=13.0)),
]
# standing: (kind, variant, colour, x, y, heading deg CCW from +X).  Back-in angle parking along the right kerb south of street A; kerb parking on street B
_EC = 142.6
PARKED = [('suv', 0, RE, 6.45, -39.9, _EC), ('taxi_suv', 1, OR, 6.5, -48.9, _EC + 1), ('sedan', 0, BK, 6.4, -56.2, _EC - 2), ('taxi_suv', 3, OR, 6.6, -67.0, _EC + .5), ('minivan', 0, CH, 6.6, -76.2, _EC - 1), ('sedan', 2, BK, 6.3, -33.2, _EC + 2), ('van', 1, WH, 6.9, -82.4, _EC), ('hatch', 1, SI, 6.4, -88.1, _EC + 1), ('suv', 1, WH, 6.6, -93.5, _EC), ('taxi', 2, YE, 6.5, -99.4, _EC),
          ('sedan', 0, GR, -29.0, 73.15, 0), ('suv', 2, WH, -36.2, 73.1, .6), ('hatch', 0, BL, -42.6, 73.1, -.5), ('van', 0, WH, -49.6, 73.2, 0), ('sedan', 1, SI, -57.5, 73.1, .5), ('sedan', 2, BG, -27.2, 96.75, 180), ('minivan', 0, WH, -34.2, 96.75, 180.6), ('box', 0, WH, -43.0, 96.55, 180), ('taxi', 0, YE, -51.5, 96.75, 179.5), ('suv', 1, CH, 20, 73.15, 0), ('hatch', 1, RE, 26.5, 73.1, 0), ('van', 1, WH, 22, 96.7, 180)]
# ================================================================= simulation
class Car:
    def __init__(self, c, i):
        self.path, self.kind, self.var, self.col, self.ref, self.v0 = c[:6]; o = c[6] if len(c) > 6 else {}; self.p = PATHS[self.path]; self.o = o; self.i = i; self.L, self.W, self.f, self.r = DIM[self.kind]; self.dir = -1 if self.path[0] == 'S' else 1
        self.hold = o.get('go', GREEN_B + 4 if 'line' in o else None); self.ax = o.get('ax') or ('x' if self.path[0] in 'AEW' else 'y'); self.sref = self.s_of(self.ref); self.vn = self.v0 * .9 if self.path[0] != 'N' else (8.5 if self.path != 'NR' else 8.5); r = rng(('drv', i)); self.T, self.a, self.b, self.s0 = r.uniform(.85, 1.25), r.uniform(1.5, 2.1), r.uniform(2.0, 2.6), r.uniform(1.7, 2.5)
        if self.kind in ('bus', 'cargo', 'school', 'box'): self.a *= .72
    def s_of(self, q):
        if self.path == 'NR': return self.p.s_at(y=q)
        if self.path in ('AR', 'BR'): return self.p.s[(np.abs(self.p.x - q) + (abs(self.p.y - (-8.8 if self.path != 'BR' else 76.4)) > .6) * 1e3).argmin()]
        return self.p.s_at(**{self.ax: q})
    def stops(self, f):
        """arc positions of the stop lines that are closed at frame f (front bumper)"""
        o = self.o; out = []
        if 'stop' in o: out.append(self.s_of(o['stop']))
        if 'line' in o and f < GREEN_B: out.append(self.s_of(o['line']))
        if self.path[0] == 'N' and self.path != 'NR' and f > RED_B - 20: out.append(self.s_of(LINE_NB_B))
        if self.path[0] == 'S' and f > RED_B - 20: out.append(self.s_of(LINE_SB_B))
        return out
def _rect(c, s): x1, y1 = c.p.at(s + c.f); x0, y0 = c.p.at(s + c.r); yaw = math.atan2(y1 - y0, x1 - x0); m = c.r / (c.f - c.r); return x0 - (x1 - x0) * m, y0 - (y1 - y0) * m, yaw
def _start(c):
    """position 1.5 s before frame 0. Waiting cars stand where the reference has them, the others are run back along their path at lane speed"""
    if c.hold is not None: return c.s_of(c.o['init']) if 'init' in c.o else c.sref
    return c.sref - c.vn * (PRE + REF) / FPS
def simulate(shift=0.):
    """until frame REF every moving car steers its cruising speed so that it is at its reference place at REF (car-following keeps priority); afterwards plain IDM"""
    cars = [Car(c, i) for i, c in enumerate(CAST)]; n = len(cars); s = np.array([_start(c) for c in cars], float) + shift; NF = F1 + PRE + 1; dt = 1 / FPS; S = np.zeros((n, NF)); V = np.zeros((n, NF)); X = np.zeros((n, NF, 3)); look = np.arange(0, 46, 1.0)
    P = np.array([[*_xy(k), math.radians(k[5]), DIM[k[0]][0], DIM[k[0]][1]] for k in PARKED]); v = np.array([c.v0 * .9 if c.hold is None else 0. for c in cars]); committed = {}
    for k in range(NF):
        f = k - PRE; R = np.array([_rect(c, s[i]) for i, c in enumerate(cars)]); S[:, k], V[:, k], X[:, k] = s, v, R; bx = np.r_[R[:, 0], P[:, 0]]; by = np.r_[R[:, 1], P[:, 1]]; bh = np.r_[R[:, 2], P[:, 2]]; bl = np.r_[[c.L for c in cars], P[:, 3]] / 2; bw = np.r_[[c.W for c in cars], P[:, 4]] / 2; bv = np.r_[v, np.zeros(len(P))]; cb, sb = np.cos(bh), np.sin(bh); acc = np.zeros(n)
        for i, c in enumerate(cars):
            vi = v[i]; v0 = c.v0
            if c.hold is not None and f < c.hold: continue
            tt, sg = c.T, c.s0
            if c.hold is None: k_ = np.clip((f - REF) / 100, 0, 1); tt = c.T * (.42 + .58 * k_); sg = c.s0 * (.65 + .35 * k_); v0 = np.clip(c.vn + .7 * (c.sref - c.vn * (REF - f) / FPS - s[i]), .3 * c.vn, 1.3 * c.vn) if f < REF else v0
            if 'vt' in c.o:                                                     # ease off before the corner, 1.7 m/s2
                d = np.arange(-4., 34, 2); px, py = c.p.at(s[i] + d); h = np.unwrap(np.arctan2(np.diff(py), np.diff(px))); q = np.nonzero(np.abs(np.diff(h)) > .07)[0]
                if len(q): v0 = min(v0, math.sqrt(c.o['vt']**2 + 2 * 1.7 * max(0, d[q[0]] - 1)))
            a = max(c.a * (1 - (max(vi, 0) / v0)**4), -2.4); near = np.abs(bx - R[i, 0]) + np.abs(by - R[i, 1]) < 75; near[i] = False; J = np.nonzero(near)[0]; gap = 1e9; vl = vi
            if len(J):
                d = look + .01; px, py = c.p.at(s[i] + c.L / 2 * 0 + d); dx = px[None] - bx[J, None]; dy = py[None] - by[J, None]; lx = dx * cb[J, None] + dy * sb[J, None]; ly = -dx * sb[J, None] + dy * cb[J, None]; m = .12 if c.o.get('thin') or cars[0] is None else .22
                th = np.array([.08 if (j < n and cars[j].o.get('thin')) else m for j in J]); hit = (np.abs(lx) < bl[J, None] + .3) & (np.abs(ly) < bw[J, None] + c.W / 2 + th[:, None])
                for q in np.nonzero(hit.any(1))[0]:
                    t = hit[q].argmax(); j = J[q]; px1, py1 = c.p.at(s[i] + d[t] + .5); h = math.atan2(py1 - py[t], px1 - px[t]); co = math.cos(h - bh[j]); ent = d[t] - ((lx[q, t] * (1 if co > 0 else -1) + bl[j]) / abs(co) if abs(co) > .5 else 1.0); g = ent - c.L / 2
                    if ent < -bl[j] : continue                      # alongside, not ahead
                    if g < gap: gap = g; vl = max(0, bv[j] * co)
            for q in c.stops(f):
                g = q - s[i] - c.L / 2; key = (i, round(q, 1))
                if g < -.3 or committed.get(key): continue
                if 'stop' not in c.o and vi * vi / (2 * 3.2) > g + .5: committed[key] = True; continue          # too late to brake: clear the junction
                if g - .4 < gap: gap = g - .2; vl = 0
            if gap < 1e8: ss = sg * (.55 if c.o.get('thin') else 1) + max(0, vi * tt + vi * (vi - vl) / (2 * math.sqrt(c.a * c.b))); a = min(a, max(c.a * (1 - (max(vi, 0) / v0)**4), -2.4) - c.a * ((ss / max(gap, .15))**2))
            acc[i] = np.clip(a, -5, c.a)
        vn = np.maximum(v + acc * dt, 0); s = s + (v + vn) / 2 * dt; v = vn
    return cars, S, V, X
def _xy(k): return k[3], k[4]
def placement():
    """(index, path, kind, metres off its reference place at REF)"""
    p = poses(); return [(i, c.path, c.kind, round(float(c.sref - p['s'][i, REF]), 1)) for i, c in enumerate(p['cars'])]
def _overlaps(cars, X, margin=.10, step=1, f0=0):
    """separating-axis test for every pair at every frame"""
    n = len(cars); L = np.r_[[c.L for c in cars], [DIM[k[0]][0] for k in PARKED]] / 2; W = np.r_[[c.W for c in cars], [DIM[k[0]][1] for k in PARKED]] / 2; name = [f'{i}:{c.path}/{c.kind}' for i, c in enumerate(cars)] + [f'parked {k[0]}@{k[4]}' for k in PARKED]; out = {}
    Q = np.array([[k[3], k[4], math.radians(k[5])] for k in PARKED]); I, J = np.triu_indices(n + len(PARKED), 1)
    for k in range(PRE + f0, X.shape[1], step):
        R = np.vstack([X[:, k], Q]); d = R[J, :2] - R[I, :2]; near = np.hypot(*d.T) < L[I] + L[J] + 1; i, j, d = I[near], J[near], d[near]; ok = np.zeros(len(i), bool); sep = np.full(len(i), -9.)
        for a, b, sg in ((i, j, 1), (j, i, -1)):
            c, s = np.cos(R[a, 2]), np.sin(R[a, 2]); r = R[b, 2] - R[a, 2]; cr, sr = np.abs(np.cos(r)), np.abs(np.sin(r)); dx, dy = np.abs(d[:, 0] * c + d[:, 1] * s), np.abs(-d[:, 0] * s + d[:, 1] * c)
            sep = np.maximum(sep, np.maximum(dx - L[a] - L[b] * cr - W[b] * sr, dy - W[a] - L[b] * sr - W[b] * cr))
        for q in np.nonzero(sep < margin)[0]: key = (name[i[q]], name[j[q]]); o = out.get(key); out[key] = (k - PRE if o is None else o[0], k - PRE, min(sep[q], 9 if o is None else o[2]))
    return [(*k, f'frames {v[0]}-{v[1]}', f'clearance {v[2]:.2f}') for k, v in out.items()]
_P = {}
def poses():
    if not _P:
        cars, S, V, X = simulate(); A = np.gradient(V, 1 / FPS, axis=1); k = np.ones(5) / 5; A = np.array([np.convolve(np.pad(a, 2, 'edge'), k, 'valid') for a in A]); _P.update(cars=cars, s=S[:, PRE:], v=V[:, PRE:], a=A[:, PRE:], X=X[:, PRE:], full=(S, V, X, A))
    return _P
def footprints(frame):
    """oriented boxes of all vehicles: (x, y, yaw, length, width, speed). frame may be fractional"""
    p = poses(); f = min(max(frame, 0), F1); i = min(int(f), F1 - 1); t = f - i; o = [(*(p['X'][k, i, :2] * (1 - t) + p['X'][k, i + 1, :2] * t), p['X'][k, i, 2], c.L, c.W, p['v'][k, i]) for k, c in enumerate(p['cars'])]
    return o + [(k[3], k[4], math.radians(k[5]), *DIM[k[0]][:2], 0.) for k in PARKED]
def check(margin=.10): p = poses(); return _overlaps(p['cars'], p['full'][2], margin)

# ================================================================= Blender side
def _curve(act, ob, path, idx, vals, const=False):
    v = np.asarray(vals, float); f = np.arange(len(v), dtype=float)
    if const: keep = np.r_[True, np.diff(v) != 0]
    elif np.ptp(v) < 1e-6: keep = np.arange(len(v)) == 0
    else: keep = np.ones(len(v), bool)
    f, v = f[keep], v[keep]; fc = act.fcurve_ensure_for_datablock(ob, path, index=idx); n = len(v); fc.keyframe_points.add(n); fc.keyframe_points.foreach_set('co', np.stack([f, v], 1).ravel()); fc.keyframe_points.foreach_set('interpolation', np.full(n, 0 if const else 1, np.int32)); fc.update()
def _spring(u, w=8.5, z=.32):
    """damped body spring, returns response to the drive u (pre-roll included)"""
    x = y = 0.; out = np.zeros(len(u)); h = 1 / FPS / 4
    for i, q in enumerate(u):
        for _ in range(4): y += (w * w * (q - x) - 2 * z * w * y) * h; x += y * h
        out[i] = x
    return out
def build():
    import bpy
    from lib.core import collection, T, R
    from assets import vehicles as VH
    C = collection('traffic'); p = poses(); bad = check(.05); print(f'[traffic] {len(CAST)} moving + {len(PARKED)} standing, overlaps: {len(bad)}', *bad[:8], sep='\n   ' if bad else ' ')
    S, V, X, A = p['full']; N = F1 + 1; t = np.arange(X.shape[1]) / FPS
    for i, c in enumerate(p['cars']):
        r = rng(('veh', i)); name = f'car{i:03d}_{c.kind}'; g = VH.rig(c.kind, C, name, tuple(np.clip(np.array(c.col) * r.uniform(.93, 1.04), 0, .85)), c.var, METAL.get(c.col, 0.), r.uniform(.1, .8)); yaw = np.unwrap(X[i, :, 2]); yr = np.gradient(yaw, 1 / FPS); big = c.kind in ('bus', 'cargo', 'school', 'box', 'van'); two = c.kind in ('moto', 'cycle')
        ro, bo = g['root'], g['body']; act = bpy.data.actions.new(name); ro.animation_data_create(); ro.animation_data.action = act
        for k, u in enumerate((X[i, :, 0], X[i, :, 1])): _curve(act, ro, 'location', k, u[PRE:])
        _curve(act, ro, 'rotation_euler', 2, yaw[PRE:])
        act = bpy.data.actions.new(name + '_b'); bo.animation_data_create(); bo.animation_data.action = act; mv = np.clip(V[i] / 4, 0, 1); ph = r.uniform(0, 9, 3)
        if two: lean = -np.arctan(V[i] * yr / 9.81) + (.030 * np.sin(t * 2.3 + ph[0]) * mv if c.kind == 'cycle' else .01 * np.sin(t * 1.3 + ph[0])); _curve(act, bo, 'rotation_euler', 0, lean[PRE:])
        else:
            pitch = _spring(-A[i] * (.0065 if big else .0095)) + .0012 * np.sin(t * 7.1 + ph[0]) * mv; roll = _spring(V[i] * yr * (.019 if big else .014), 7) + .0016 * np.sin(t * 5.3 + ph[1]) * mv; _curve(act, bo, 'rotation_euler', 1, pitch[PRE:]); _curve(act, bo, 'rotation_euler', 0, roll[PRE:]); _curve(act, bo, 'location', 2, (.004 * np.sin(t * 8.3 + ph[2]) * mv)[PRE:])
        on = False; br = np.zeros(X.shape[1])
        for k in range(len(br)): on = (A[i, k] < -.18 or V[i, k] < .25) if on else (A[i, k] < -.55 or V[i, k] < .15); br[k] = on
        _curve(act, bo, 'color', 3, br[PRE:], True)
        lat = np.gradient(np.interp(S[i] + 14, S[i], yaw) if False else yaw, 1 / FPS); side = c.o.get('ind') or {'N12': 2, 'N21': 1, 'N3': 2, 'S21': 2}.get(c.path, 0)
        if side:                                                     # indicator runs from ~2 s before the manoeuvre until it ends
            ah = np.array([c.p.at(s + np.arange(0, 22, 2.)) for s in S[i]]); hd = np.unwrap(np.arctan2(np.diff(ah[:, 1], axis=1), np.diff(ah[:, 0], axis=1)), axis=1); act_ = np.ptp(hd, axis=1) > .05; bl = act_ & ((t * 1.45 + ph[0]) % 1 < .52); _curve(act, bo, 'pass_index', 0, np.where(bl, side, 0)[PRE:], True) if False else _blink(bo, act, np.where(bl, side, 0)[PRE:])
        if g['fl']:
            x1, y1 = c.p.at(S[i] + c.f + .4); x0, y0 = c.p.at(S[i] + c.f - .4); st = np.arctan2(y1 - y0, x1 - x0) - yaw; st = np.clip((st + math.pi) % (2 * math.pi) - math.pi, -.65, .65); sp = S[i] / g['d'].r; sp = sp - sp[PRE]
            for o, sg, off in ((g['fl'], 1, 0), (g['fr'], -1, math.pi)): act = bpy.data.actions.new(o.name); o.animation_data_create(); o.animation_data.action = act; _curve(act, o, 'rotation_euler', 2, st[PRE:] + off); _curve(act, o, 'rotation_euler', 1, sg * sp[PRE:])
            o = g['rear']; act = bpy.data.actions.new(o.name); o.animation_data_create(); o.animation_data.action = act; _curve(act, o, 'rotation_euler', 1, sp[PRE:])
    for i, k in enumerate(PARKED): r = rng(('park', i)); VH.put(k[0], C, T(k[3], k[4], 0) @ R(k[5]), k[2], k[1], METAL.get(k[2], 0.), r.uniform(.3, 1), r.choice([0, 0, 8, -14, 22]))
def _blink(ob, act, v): _curve(act, ob, 'pass_index', 0, v, True)
