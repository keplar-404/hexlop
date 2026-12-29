"""VEHICLE LIBRARY: original, unbranded vehicles in metres. Local axes: +X = front of the vehicle, +Y = its left, z=0 road, origin mid-length.

make(kind, variant=0) -> Veh(body mesh, wheel meshes, dimensions)        cached, linked mesh data
put(kind, coll, matrix, color, variant, metal, dirt) -> [objects]         one finished standing vehicle (static)
rig(kind, coll, name, color, variant, ...) -> dict(root, body, fl, fr, rear)   empty + parts ready for animation (assets/traffic.py)
Kinds: KINDS.  Paint colour = object colour, brake lamps = object colour alpha, indicators = pass_index (see lib/mats/vehicles.py).

Bodies are lofted: a side profile and a plan outline are swept into smooth cross sections, then wheel arches, window openings, shut lines,
lamps and trim are cut / laid onto that same analytic surface, so everything follows the curvature."""
import bpy, math, numpy as np
from types import SimpleNamespace as NS
from lib.core import *
from lib.core import _x
hypot, pi = math.hypot, math.pi

class VB(MB):
    """MB with a current transform."""
    M = None
    def add(self, V, F, mat, uv=None, rnd=None, smooth=False):
        V = np.asarray(V, float).reshape(-1, 3); return super().add(V if self.M is None else _x(V, self.M), F, mat, uv, rnd, smooth)

# ================================================================= curves and lofts
def pch(*pts):
    """monotone cubic through (x, y) points"""
    x, y = np.array(sorted(pts), float).T; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1): m[i] = 0 if d[i-1] * d[i] <= 0 else 2 * d[i-1] * d[i] / (d[i-1] + d[i])
    def f(q):
        q = np.clip(q, x[0], x[-1]); i = np.clip(np.searchsorted(x, q, 'right') - 1, 0, len(h) - 1); t = (q - x[i]) / h[i]
        return (2*t**3 - 3*t**2 + 1) * y[i] + (t**3 - 2*t**2 + t) * h[i] * m[i] + (3*t**2 - 2*t**3) * y[i+1] + (t**3 - t**2) * h[i] * m[i+1]
    return f
def stations(a, b, step, keys=()):
    k = np.unique(np.round([q for q in keys if a - 1e-6 <= q <= b + 1e-6] + [a, b], 5)); u = np.linspace(a, b, max(2, int(round((b - a) / step)) + 1))
    u = u[np.abs(u[:, None] - k).min(1) > step * .3]; return np.unique(np.r_[k, u])
def faces(nx, nv, flip=False):
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); F = np.stack([a, a + nv, a + nv + 1, a + 1], 1); return F[:, ::-1] if flip else F
def emit(b, V, F, mats, rnd=.5, smooth=True):
    """grid with a material name per face ('' = hole)"""
    mats = np.asarray(mats)
    for m in np.unique(mats):
        if m == '': continue
        f = F[mats == m]; u, inv = np.unique(f, return_inverse=True); b.add(V[u], inv.reshape(f.shape), str(m), None, rnd, smooth)
VS = np.r_[np.linspace(0, 1, 9), 1 + np.linspace(0, 1, 6)[1:], 2 + np.linspace(0, 1, 7)[1:]]             # section parameter: side 0..1, shoulder 1..2, top 2..3
def loft(b, P, xs, matfn, vs=VS, rnd=.5):
    """both flanks and the top in one smooth skin. Signed v: negative = right side (y<0)."""
    v = np.r_[-vs, vs[::-1][1:]]; X, V = np.meshgrid(xs, v, indexing='ij'); Q = P(X.ravel(), V.ravel()); F = faces(len(xs), len(v))
    xc = (xs[:-1, None] + xs[1:, None]) / 2 + 0 * v[None, 1:]; mv = (v[:-1] + v[1:]) / 2; mv[len(vs) - 1] = (vs[-1] + vs[-2]) / 2; vc = np.repeat(mv[None], len(xs) - 1, 0)
    emit(b, Q, F, matfn(xc.ravel(), vc.ravel()), rnd)
def cap(b, P, x, sign, bulge, matfn, vs=VS, n=14, rnd=.5):
    """closes the loft at x. sign +1 front, -1 rear. matfn(v, s) with s = -1..1 across"""
    s = np.linspace(-1, 1, n + 1); E = P(np.full(len(vs), x), vs); Z = E[:, 2]; Y = E[:, 1]; hv = np.clip(vs, 0, 2) / 2
    V = np.stack([(E[:, 0][:, None] + sign * bulge * (1 - s[None]**2) * np.sin(pi * np.clip(hv * .9 + .08, 0, 1))[:, None]).ravel(), (Y[:, None] * s[None]).ravel(), np.repeat(Z, n + 1)], 1)
    vc = np.repeat((vs[:-1] + vs[1:]) / 2, n); sc = np.tile((s[:-1] + s[1:]) / 2, len(vs) - 1); emit(b, V, faces(len(vs), n + 1, sign > 0), matfn(vc, sc), rnd)
def normal(P, x, v):
    e = 1e-3; A = P(x + e, v) - P(x - e, v); w = np.clip(v, -2.995, 2.995); B = P(x, w + e) - P(x, w - e); n = np.cross(A, B); n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    return n * np.where(v < 0, 1, -1)[:, None] * np.sign(1.0)
def _out(P, x, v):
    n = normal(P, x, v); q = P(x, v); w = q - np.array([0, 0, .6]); w[:, 0] = 0; return q, n * np.where((n * w).sum(1) < 0, -1, 1)[:, None]
def patch(b, P, x0, x1, v0, v1, off, mat, nx=None, nv=8, sym=True, rnd=.5, slant=0):
    """skin panel lying `off` above the surface. slant shifts x with v (raked edges)."""
    nx = nx or max(2, int(abs(x1 - x0) / .08) + 1); X, W = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(v0, v1, nv + 1), indexing='ij'); X = X + slant * (W - v0) / (v1 - v0)
    for sg in ((1, -1) if sym is True else (sym,)):
        q, n = _out(P, X.ravel(), sg * W.ravel()); b.add(q + n * off, faces(nx + 1, nv + 1, sg > 0), mat, None, rnd, True)
def line(b, P, pts, w, mat='veh_gap', off=.004, sym=True, step=.06):
    """shut line / trim strip of width w following the surface through (x, v) points"""
    A = np.array(pts, float); out = [A[0]]
    for p, q in zip(A[:-1], A[1:]): n = max(2, int(abs(q - p) @ [1, .5] / step)); out += [p + (q - p) * t for t in np.linspace(0, 1, n + 1)[1:]]
    A = np.array(out)
    for sg in ((1, -1) if sym is True else (sym,)):
        q, n = _out(P, A[:, 0], sg * A[:, 1]); t = np.gradient(q, axis=0); s = np.cross(n, t); s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-12; q = q + n * off
        b.add(np.hstack([q - s * w / 2, q + s * w / 2]).reshape(-1, 3), faces(len(A), 2), mat, None, .5, True)
def at(P, x, v): return P(np.array([x], float), np.array([v], float))[0]

def section(zd, w, zs, r, tuck=(.05, .035), crown=.03, arches=(), bow=None, crease=.008):
    """cross-section surface P(x, v). zd top height, w half width, zs sill: functions of x. r shoulder radius."""
    def P(x, v):
        a = np.abs(v); sg = np.where(v < 0, -1., 1.); zt = zd(x); hw = w(x); z0 = zs(x) * np.ones_like(x); zb = z0
        for xc, zc, R in arches: k = R * R - (x - xc)**2; z0 = np.where(k > 0, np.maximum(z0, zc + np.sqrt(np.maximum(k, 0))), z0)
        rr = np.minimum(r, .42 * np.maximum(zt - z0, .01)); ze = zt - rr; t = np.clip(a, 0, 1); z = z0 + t * (ze - z0)
        if arches: sp = np.minimum(max(zc + R for _, zc, R in arches) + .02, zb + .97 * (ze - zb)); ts = (sp - zb) / (ze - zb); z = np.where(t < ts, z0 + t / ts * (sp - z0), zb + t * (ze - zb))     # only the panel below the arch tops bends around them
        k = np.clip((z - .18) / np.maximum(zt - .18, .05), 0, 1)
        y = hw - tuck[0] * (np.clip(.42 - k, 0, 1) / .42)**2 - tuck[1] * np.clip((k - .5) / .5, 0, 1)**1.5 + crease * np.exp(-((k - .70) / .07)**2)
        ye = hw - tuck[1] * np.clip(((ze - .18) / np.maximum(zt - .18, .05) - .5) / .5, 0, 1)**1.5
        c = np.clip(a - 1, 0, 1) * pi / 2; y = np.where(a > 1, ye - rr * 1.5 * (1 - np.cos(c)), y); z = np.where(a > 1, ze + rr * np.sin(c), z); yt = ye - 1.5 * rr
        q = np.clip(a - 2, 0, 1); y = np.where(a > 2, yt * (1 - q), y); z = np.where(a > 2, zt + crown * (1 - (1 - q)**2), z)
        return np.stack([x if bow is None else x + bow(x) * (1 - (y / hw)**2), sg * y, z], 1)
    return P
def cabin(zd, roof, w, inset, tumble, H, r=.10, crown=.035, bow=lambda x: 0 * x):
    """greenhouse surface"""
    def P(x, v):
        a = np.abs(v); sg = np.where(v < 0, -1., 1.); zb = zd(x) - .03; zt = np.maximum(roof(x), zb + .004); h = zt - zb; hb = w(x) - inset; rr = np.minimum(r, .42 * h); Hc = np.maximum(H - zb, .2)
        z = zb + np.clip(a, 0, 1) * (h - rr); y = hb - tumble * (z - zb) / Hc; ye = hb - tumble * (h - rr) / Hc; c = np.clip(a - 1, 0, 1) * pi / 2
        y = np.where(a > 1, ye - rr * 1.3 * (1 - np.cos(c)), y); z = np.where(a > 1, zt - rr + rr * np.sin(c), z); yt = ye - 1.3 * rr; q = np.clip(a - 2, 0, 1)
        y = np.where(a > 2, yt * (1 - q), y); z = np.where(a > 2, zt + crown * np.minimum(1, h / .35) * (1 - (1 - q)**2), z); return np.stack([x + bow(x) * (1 - (y / hb)**2), sg * y, z], 1)
    return P

# ================================================================= small parts
def lathe(b, prof, seg, mat, m=None, rnd=.5):
    """profile [(r, h)] spun about local Y (wheels)"""
    p = np.array(prof, float); a = np.arange(seg + 1) * 2 * pi / seg; V = np.stack([(p[:, :1] * np.cos(a)).ravel(), np.repeat(p[:, 1], seg + 1), (p[:, :1] * np.sin(a)).ravel()], 1); b.add(_x(V, m), faces(len(p), seg + 1), mat, None, rnd, True)
def ell(b, c, r, mat, n=10, m=None, rnd=None):
    u, v = np.meshgrid(np.linspace(0, 2*pi, n + 1), np.linspace(-pi/2, pi/2, n // 2 + 1), indexing='ij'); V = np.stack([np.cos(u)*np.cos(v)*r[0] + c[0], np.sin(u)*np.cos(v)*r[1] + c[1], np.sin(v)*r[2] + c[2]], -1).reshape(-1, 3); b.add(_x(V, m), faces(n + 1, n // 2 + 1), mat, None, rnd, True)
_TX = {}
def text(b, s, m, h, mat, wide=1.0, bold=.02, bend=0.):
    """lettering of cap height h, centred, in the local XY plane of m. bend: drops with X squared, to follow a crowned roof"""
    if s not in _TX:
        c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.offset = bold; c.resolution_u = 2; c.fill_mode = 'FRONT'; o = bpy.data.objects.new('t', c); me = o.to_mesh(); me.calc_loop_triangles()
        V = np.array([v.co[:] for v in me.vertices]); F = np.array([t.vertices[:] for t in me.loop_triangles]); o.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(c)
        V = V - (V.min(0) + V.max(0)) / 2; V = V / (V[:, 1].max() * 2); _TX[s] = V, F
    V, F = _TX[s]; V = V * [h * wide, h, 0]; V[:, 2] = -bend * V[:, 0]**2; b.add(_x(V, m), F, mat, None, .5)
def face(x, y, z, d):
    """4x4 for flat art: d = 'L','R' flanks, 'F','B' ends, 'T'/'t' roof readable from behind / from the front. Local X = reading direction"""
    X, Y = {'L': ((-1, 0, 0), (0, 0, 1)), 'R': ((1, 0, 0), (0, 0, 1)), 'F': ((0, 1, 0), (0, 0, 1)), 'B': ((0, -1, 0), (0, 0, 1)), 'T': ((0, -1, 0), (1, 0, 0)), 't': ((0, 1, 0), (-1, 0, 0))}[d]
    m = np.eye(4); m[:3, 0] = X; m[:3, 1] = Y; m[:3, 2] = np.cross(X, Y); m[:3, 3] = (x, y, z); return m
def plate(b, x, z, d, s):
    m = face(x, 0, z, d); b.box((-.155, -.08, -.004), (.155, .08, .006), 'veh_cream', 0, m); text(b, s, m @ T(0, 0, .009), .062, 'veh_navy', .95)
def wheel(r, w, style):
    """one wheel, axle along Y, outer side +Y"""
    b = VB('w' + style); t = w / 2; sh = .035 * r / .33; ri = r * (.70 if style[0] != 'T' else .60)
    lathe(b, [(ri, -t * .9), (ri + .01, -t), (r - sh, -t), (r - sh * .3, -t + sh * .3), (r, -t + sh), (r, -.012), (r - .008, -.010), (r - .008, .010), (r, .012), (r, t - sh), (r - sh * .3, t - sh * .3), (r - sh, t), (ri + .01, t), (ri, t * .9)], 30, 'veh_tyre')
    if style[0] == 'T':            # truck / bus steel disc with hand holes, studs, hub
        lathe(b, [(ri, t * .92), (ri - .02, t * .8), (ri - .03, t * .3), (.17, t * .42), (.15, t * .55), (.09, t * .60), (.085, t * .95), (0.001, t * 1.0)], 24, 'veh_white' if style == 'TW' else 'veh_alu')
        for k in range(8): a = k * pi / 4; b.cyl((.135 * math.cos(a), t * .5, .135 * math.sin(a)), (.135 * math.cos(a), t * .66, .135 * math.sin(a)), .014, 'veh_chrome', 6); b.cyl((.22 * math.cos(a+.3), t * .30, .22 * math.sin(a+.3)), (.22 * math.cos(a+.3), t * .385, .22 * math.sin(a+.3)), .028, 'veh_gap', 10)
        lathe(b, [(ri, -t * .9), (.05, -t * .2)], 18, 'veh_under')
    else:
        rim = 'veh_rim_dark' if 'D' in style else 'veh_rim'; n = {'5': 5, '7': 7, 'M': 10}[style[0]]
        lathe(b, [(ri, t * .92), (ri - .012, t * .9), (ri - .02, t * .55), (ri - .03, -t * .4)], 30, rim); lathe(b, [(ri - .03, -t * .4), (.06, -t * .4), (.001, -t * .4)], 20, 'veh_under'); lathe(b, [(ri - .06, 0), (.07, .012), (.06, .012)], 24, 'veh_steel')
        for k in range(n):
            for s in ((-.12, .12) if style[0] == '5' else (0,)):
                a = k * 2 * pi / n; e = a + s; p0 = np.array([.045 * math.cos(a), t * .62, .045 * math.sin(a)]); p1 = np.array([(ri - .012) * math.cos(e), t * .78, (ri - .012) * math.sin(e)]); b.beam(p0, p1, .030 if style[0] != '5' else .024, .03, rim, (0, 1, 0), .005)
        lathe(b, [(.066, t * .5), (.066, t * .72), (.04, t * .78), (.001, t * .78)], 16, rim)
    return b
def seat(b, x, y, z, mat, w=.50, head=.19):
    b.box((x - .26, y - w/2, z), (x + .27, y + w/2, z + .16), mat, .035); b.box((-.06, -w/2, 0), (.07, w/2, .60), mat, .035, T(x - .27, y, z + .10) @ R(-14, 'y'))
    if head: b.box((x - .47, y - .13, z + .72), (x - .37, y + .13, z + .72 + head), mat, .03)
def person(b, x, y, z, cloth='veh_cloth_a', drive=True):
    """seated occupant, seen through glass from above"""
    ell(b, (x - .16, y, z + .38), (.13, .21, .30), cloth, 10); ell(b, (x - .15, y, z + .80), (.10, .085, .125), 'veh_skin', 10); ell(b, (x - .17, y, z + .84), (.105, .09, .10), 'veh_int', 10)
    for s in (-1, 1): b.tube([(x - .12, y + s * .21, z + .55), (x + .10, y + s * .24, z + .34), (x + .36, y + s * .15, z + .42)] if drive else [(x - .12, y + s * .21, z + .55), (x + .05, y + s * .24, z + .28), (x + .22, y + s * .08, z + .22)], .045, cloth, 7, .05)
    b.beam((x - .1, y - .1, z + .17), (x + .36, y - .1, z + .19), .14, .13, 'veh_int', bevel=.03); b.beam((x - .1, y + .1, z + .17), (x + .36, y + .1, z + .19), .14, .13, 'veh_int', bevel=.03)
def mirror(b, x, y, z, s, mat='veh_paint', k=1.0):
    b.box((x - .09 * k, s * (y + .05), z), (x + .07 * k, s * (y + .25 * k), z + .15 * k), mat, .03 * k); b.box((x - .095 * k, s * (y + .065), z + .015), (x - .088 * k, s * (y + .235 * k), z + .135 * k), 'veh_chrome'); b.beam((x, s * (y - .04), z + .01), (x, s * (y + .09), z + .03), .07, .03, 'veh_trim')

def flare(b, x, y, z, R_, sg, w=.055, t=.024):
    """moulded wheel-arch lip, upper half ring"""
    a = np.radians(np.linspace(-14, 194, 27)); V = np.concatenate([np.stack([x + q * np.cos(a), np.full(27, y + sg * h), z + q * np.sin(a)], 1) for q, h in ((R_ + w, 0), (R_ + w - .012, t), (R_ + .004, t), (R_ - .006, -.03))]); b.add(V, faces(4, 27, sg > 0), 'veh_trim', None, .5, True)
# ================================================================= the car generator
def car(b, s):
    """s: dict of proportions. Lofted lower body + greenhouse with real openings, interior, lamps, trim."""
    g = NS(**{**dict(W=.93, r=.10, tumble=.17, inset=.085, tyre=.335, arch=.385, bow=.10, rbow=-.07, sides=(), doors=(), wx=(0, 0), bx=None, seats=((-.05, 2), (-.74, 3)), smat='veh_int', driver='veh_cloth_a', crown=.034, deckopen=None, grille='wide', tail='wide', flare=0, clad=False, pano=None, rails=False, rc=.10,
                       tint='veh_glass_tint', back_glass=True, hood_v=2.12, fin=True, plates='T4K 7129', ztuck=(.055, .035), pillar_black=True, mirrors=True, hoodcut=True, endcap=False), **s})
    xF, xR, f, rr = g.xF, g.xR, g.axF, g.axR; AX = [c for c in (f, rr) if c > xR]; zd = pch(*g.deck); w0 = pch(*g.plan); roof = pch(*g.roof); R_ = g.arch; zc = g.tyre
    fl = lambda x: .022 * np.exp(-((x - f) / .42)**4) + .020 * np.exp(-((x - rr) / .42)**4)
    w = lambda x: w0(x) + fl(x); zs = pch((xR, .30), (xR + .35, .24), (xR + .9, .20), (f - .5, .20), (xF - .35, .20), (xF, .22)); A = [(c, zc, R_) for c in AX]
    P = section(zd, w, zs, g.r, g.ztuck, g.crown, A); Gp = cabin(zd, roof, w, g.inset, g.tumble, g.H, g.rc, g.crown + .006, lambda x: np.interp(x, [g.cab[0], g.cab[0] + .5, g.cab[1] - .7, g.cab[1]], [g.rbow, 0, 0, g.bow]))
    arch = [c + R_ * k for c in AX for k in (-1.004, -1, -.97, -.9, -.78, -.62, -.42, -.2, 0, .2, .42, .62, .78, .9, .97, 1, 1.004)]; cb, cf = g.cab
    xs = stations(xR, xF, .10, arch + [cb + .06, cf - .06] + (list(g.deckopen) if g.deckopen else []) + [xR + .03, xR + .07, xR + .13, xR + .2, xF - .03, xF - .07, xF - .13, xF - .2])
    def mb(x, v):
        a = np.abs(v); m = np.full(len(x), 'veh_paint', object); m[(a > 2) & (x > cb + .06) & (x < cf - .06)] = ''
        if g.deckopen: m[(a > 2) & (x > g.deckopen[0]) & (x < g.deckopen[1])] = ''
        if g.clad: m[a < .22] = 'veh_trim'
        return m.astype(str)
    loft(b, P, xs, mb)
    cap(b, P, xF, 1, .10, lambda v, t: np.where(v < (.30 if g.grille else .15), 'veh_trim', 'veh_paint'), rnd=.5); cap(b, P, xR, -1, .06, lambda v, t: np.where(v < .16, 'veh_trim', 'veh_paint'))
    # ------------------------------------------------ greenhouse with openings
    W0, W1 = g.wx; keys = [W0, W1] + [k for q in g.sides for k in q] + (list(g.bx) if g.bx else []); gx = stations(cb, cf, .085, keys); gv = np.unique(np.r_[VS, .10, .90, 2.06])
    def mg(x, v):
        a = np.abs(v); m = np.full(len(x), 'veh_paint', object); sd = (a > .10) & (a < .90)
        if g.pillar_black and g.sides: m[(a < .9) & (x > g.sides[-1][0]) & (x < g.sides[0][1])] = 'veh_black'
        for q0, q1 in g.sides: m[sd & (x > q0) & (x < q1)] = ''
        m[(a > 2.06) & (x > W0) & (x < W1)] = ''
        if g.bx and g.back_glass: m[(a > 2.06) & (x > g.bx[0]) & (x < g.bx[1])] = ''
        return m.astype(str)
    loft(b, Gp, gx, mg, gv)
    if g.endcap: cap(b, Gp, cb, -1, .015, lambda v, t: np.full(len(v), 'veh_paint'))
    patch(b, Gp, W0 - .005, W1 + .012, 2.03, 3, -.004, 'veh_glass', 9, 8); [line(b, Gp, [(W0, 2.06), (W0, 3)], .05, 'veh_gap', .002), line(b, Gp, [(W0, 2.05), (W1, 2.05)], .035, 'veh_gap', .002)]
    if g.bx and g.back_glass: patch(b, Gp, g.bx[0] - .012, g.bx[1] + .005, 2.03, 3, -.004, g.tint, 7, 8); line(b, Gp, [(g.bx[1], 2.06), (g.bx[1], 3)], .05, 'veh_gap', .002); line(b, Gp, [(g.bx[0], 2.05), (g.bx[1], 2.05)], .03, 'veh_gap', .002); patch(b, Gp, g.bx[1] + .03, g.bx[1] + .055, 2.7, 3, .004, 'veh_stop', 1, 3)
    for k, (q0, q1) in enumerate(g.sides): patch(b, Gp, q0 - .004, q1 + .004, .08, .92, -.004, 'veh_glass' if k == 0 else g.tint, None, 4); line(b, Gp, [(q0, .10), (q1, .10)], .018, 'veh_chrome' if not g.clad else 'veh_trim', .004)
    # ------------------------------------------------ cowl, wipers, shut lines, handles
    c0 = cf - .10; patch(b, P, c0 - .04, c0 + .13, 2.10, 3, .006, 'veh_trim', 3, 8)
    for y0, y1 in ((.52, -.04), (-.06, -.60)):
        q = [at(Gp, x, v) for x, v in ()]; k = 8; ys = np.linspace(y0, y1, k); xw = W1 - .02; hb = w(np.array([xw]))[0] - g.inset; pts = []
        for i, y in enumerate(ys): xx = xw - .10 * math.sin(i / (k - 1) * 1.2); zz = roof(np.array([xx]))[0]; pts.append((xx + g.bow * .9 * (1 - (y / hb)**2) + .015, y, zz + .030))
        b.tube(pts, .008, 'veh_gap', 5, .01); b.beam((pts[0][0] + .10, pts[0][1] * .3 + pts[-1][1] * .7 , pts[0][2] - .035), pts[4], .018, .012, 'veh_gap')
    if g.hoodcut:
        hf = xF - .13; line(b, P, [(c0 + .05, g.hood_v), (hf - .10, g.hood_v), (hf, g.hood_v + .12), (hf + .01, 3)], .014); [line(b, P, [(c0, v), (xF - .35, v + .06)], .012, 'veh_gap', .0035) for v in ()]
        line(b, P, [(c0 + .1, 2.42), (xF - .28, 2.52)], .03, 'veh_paint', .006)
    for x0, x1 in g.doors: line(b, P, [(x0, 2.0), (x0, .7), (x0 + (.0 if x0 > rr + .6 else .16), .12)], .013); line(b, P, [(x1, 2.0), (x1, .12)], .013); line(b, P, [(x0 + .02, .12), (x1, .12)], .012); p = at(P, x0 + .16, .80); [b.box((p[0] - .10, y * (p[1] - .012), p[2] - .012), (p[0] + .10, y * (p[1] + .028), p[2] + .014), 'veh_paint', .010) for y in (1, -1)]
    if g.trunk: t0, t1 = g.trunk; line(b, P, [(t1, 3), (t1, g.hood_v), (t0, g.hood_v), (t0, 3)], .013)
    line(b, P, [(xF - .22, .05), (xF - .20, 1.0)], .010); line(b, P, [(xR + .24, .05), (xR + .22, .9)], .010)
    if not g.deckopen and len(AX) > 1: p = at(P, rr - .02, .93); b.box((p[0] - .075, p[1] - .010, p[2] - .075), (p[0] + .075, p[1] + .004, p[2] + .06), 'veh_paint', .004)
    # ------------------------------------------------ lamps, grille, plates, bumpers
    zf = at(P, xF, 1.5)[2]; patch(b, P, xF - .36, xF - .02, .62, 1.75, .005, 'veh_lens', 5, 6, slant=-.10); patch(b, P, xF - .22, xF - .05, .86, 1.32, .011, 'veh_head', 3, 4, slant=-.05); patch(b, P, xF - .335, xF - .28, .70, 1.0, .010, 'veh_ind_l', 1, 3, 1); patch(b, P, xF - .335, xF - .28, .70, 1.0, .010, 'veh_ind_r', 1, 3, -1)
    e = at(P, xF, .5); hw = e[1]; zt = at(P, xF, 1.2)[2]
    for sg in (1, -1): b.box((xF - .05, sg * hw * .60, zt - .13), (xF + .055, sg * hw * .99, zt - .01), 'veh_lens', .02); b.box((xF, sg * hw * .68, zt - .10), (xF + .068, sg * hw * .93, zt - .05), 'veh_head', .008); b.box((xF - .02, sg * hw * .74, .34), (xF + .06, sg * hw * .92, .41), 'veh_trim', .01)
    if g.grille:
        z0, z1 = (.50, zt - .03) if g.grille == 'tall' else (zt - .17, zt - .04); b.box((xF, -hw * .56, z0), (xF + .105, hw * .56, z1), 'veh_black', .02); [b.box((xF + .02, -hw * .53, z), (xF + .113, hw * .53, z + .012), 'veh_chrome') for z in np.linspace(z0 + .03, z1 - .03, 4 if g.grille != 'tall' else 6)]
    b.box((xF, -hw * .80, .29), (xF + .105, hw * .80, .43), 'veh_trim', .02); plate(b, xF + .113, .47, 'F', g.plates)
    patch(b, P, xR + .02, xR + .24, .72, 1.75, .005, 'veh_tail', 4, 6, slant=.03); patch(b, P, xR + .25, xR + .30, .78, 1.2, .006, 'veh_ind_l', 1, 3, 1); patch(b, P, xR + .25, xR + .30, .78, 1.2, .006, 'veh_ind_r', 1, 3, -1)
    e = at(P, xR, .5); hw = e[1]; zt = min(at(P, xR, 1.0)[2], 1.12)
    for sg in (1, -1): b.box((xR - .035, sg * hw * .62, zt - .15), (xR + .05, sg * hw * .995, zt + .01), 'veh_tail', .015); b.box((xR - .042, sg * hw * .66, zt - .115), (xR, sg * hw * .78, zt - .035), 'veh_lens', .005)
    if g.tail == 'bar': b.box((xR - .060, -hw * .62, zt - .065), (xR, hw * .62, zt - .025), 'veh_tail', .006)
    b.box((xR - .075, -hw * .92, .42), (xR + .02, hw * .92, .60), 'veh_paint' if not g.clad else 'veh_trim', .03); b.box((xR - .070, -hw * .70, .27), (xR, hw * .70, .41), 'veh_trim', .02); plate(b, xR - .082, .68 if not g.deckopen else .52, 'B', g.plates)
    for y in (-.52, .52): b.cyl((xR - .07, y * hw / .75, .27), (xR + .15, y * hw / .75, .27), .035, 'veh_chrome', 10)
    if g.mirrors: p = at(Gp, g.sides[0][1] - .18, .05); [mirror(b, p[0] + .02, p[1] - .01, p[2] + .03, q) for q in (1, -1)]
    if g.fin: p = at(Gp, g.fin if g.fin is not True else (g.bx[1] if g.bx else cb) + .22, 3); m = T(p[0], 0, p[2] - .003); b.add(_x(np.array([[.09, 0, 0], [-.07, .022, 0], [-.07, -.022, 0], [-.075, 0, .06]]), m), [[0, 1, 3], [1, 2, 3], [2, 0, 3]], 'veh_trim')
    if g.pano: patch(b, Gp, g.pano[0], g.pano[1], 2.16, 3, .005, 'veh_black', 5, 6)
    if g.rails: [b.tube([np.array(at(Gp, g.rails[0], v)) - [0, 0, .01], np.array(at(Gp, g.rails[0] + .12, v)) + [0, 0, .045], np.array(at(Gp, (g.rails[0] + g.rails[1]) / 2, v)) + [0, 0, .05], np.array(at(Gp, g.rails[1] - .12, v)) + [0, 0, .045], np.array(at(Gp, g.rails[1], v)) - [0, 0, .01]], .016, 'veh_alu', 7, .05) for v in (1.9, -1.9)]
    if g.clad: [flare(b, c, sg * (w(np.array([c]))[0] - .004), zc, R_, sg) for c in AX for sg in (1, -1)]
    # ------------------------------------------------ under-structure, wheel wells, cabin
    b.box((xR + .30, -g.W + .16, .19), (xF - .30, g.W - .16, .34), 'veh_under'); b.box((cb + .05, -g.W + .10, .33), (cf, g.W - .10, .40), g.smat)
    for x0, x1 in ((f + R_ + .02, xF - .06), (xR + .06, rr - R_ - .02), ((rr + R_ if len(AX) > 1 else xR) + .02, f - R_ - .02)):
        if x1 > x0: h = min(w0(np.array([x0, x1]))) - .085; b.box((x0, -h, .24), (x1, h, .60), 'veh_under')
    for c in AX: b.box((c - R_, -.55, .25), (c + R_, .55, .78), 'veh_under')
    zb = float(zd(np.array([(cf + cb) / 2]))[0]); [b.box((cb + .1, y * (g.W - .10), .40), (cf - .1, y * (g.W - .145), zb - .04), g.smat, .01) for y in (1, -1)]
    b.box((cf - .62, -g.W + .14, .62), (cf - .12, g.W - .14, zb - .045), 'veh_int', .05); b.box((cf - .80, -.12, .40), (cf - .3, .12, .72), 'veh_int', .02); b.box((cf - .63, -.11, zb - .10), (cf - .60, .13, zb - .01), 'veh_dash', .004)
    for x, n in g.seats:
        for y in ((-.37, .37) if n == 2 else (-.42, 0, .42)): seat(b, x, y, .40 if g.H < 1.6 else .55, g.smat, .50 if n == 2 else .42, .19 if n == 2 else .07)
    x = g.seats[0][0]; z = .40 if g.H < 1.6 else .55
    if g.driver: person(b, x, .37, z + .02, g.driver); m = T(x + .42, .37, z + .42) @ R(65, 'y'); b.ring((x + .42, .37, z + .42), .185, .155, .025, 'veh_int_grey', 18, R(65, 'y'))
    return P, Gp, g

SEDAN = dict(xF=2.42, xR=-2.42, axF=1.46, axR=-1.36, H=1.45, W=.92, deck=((2.42, .60), (2.36, .70), (2.15, .785), (1.7, .865), (1.05, .945), (0, .955), (-1.0, .985), (-1.7, 1.045), (-2.15, 1.06), (-2.34, 1.03), (-2.42, .93)),
             plan=((2.42, .66), (2.30, .79), (2.05, .875), (1.4, .91), (0, .92), (-1.4, .915), (-2.0, .88), (-2.28, .81), (-2.42, .70)), roof=((1.10, .93), (.82, 1.07), (.35, 1.315), (.12, 1.405), (-.25, 1.45), (-.75, 1.425), (-1.05, 1.36), (-1.45, 1.20), (-1.86, 1.03)),
             cab=(-1.86, 1.10), wx=(.28, 1.00), bx=(-1.68, -1.06), sides=((-.22, .86), (-1.00, -.32), (-1.30, -1.07)), doors=((-.27, .82), (-1.06, -.27)), trunk=(-2.30, -1.80))
SUV = dict(xF=2.36, xR=-2.30, axF=1.45, axR=-1.36, H=1.71, W=.94, tyre=.36, arch=.41, deck=((2.36, .74), (2.30, .88), (2.1, .965), (1.6, 1.03), (1.0, 1.08), (0, 1.07), (-1.2, 1.10), (-2.0, 1.12), (-2.22, 1.10), (-2.30, 1.02)),
           plan=((2.36, .72), (2.25, .84), (2.0, .91), (1.4, .935), (0, .94), (-1.5, .94), (-2.05, .90), (-2.22, .85), (-2.30, .78)), roof=((1.08, 1.06), (.78, 1.24), (.36, 1.52), (.10, 1.645), (-.4, 1.70), (-1.2, 1.69), (-1.72, 1.64), (-1.98, 1.42), (-2.20, 1.10)),
           cab=(-2.20, 1.08), wx=(.27, .99), bx=(-2.12, -1.78), sides=((-.20, .84), (-1.06, -.30), (-1.66, -1.14)), doors=((-.25, .82), (-1.08, -.25)), trunk=None, rbow=-.05, seats=((-.02, 2), (-.95, 3)), clad=True, grille='tall', rails=(-1.5, .05), tumble=.15)
HATCH = dict(xF=2.02, xR=-2.0, axF=1.22, axR=-1.28, H=1.50, W=.88, tyre=.315, arch=.36, deck=((2.02, .66), (1.96, .78), (1.75, .865), (1.3, .94), (.95, .985), (0, .98), (-1.0, 1.01), (-1.75, 1.03), (-1.93, 1.0), (-2.0, .92)),
             plan=((2.02, .64), (1.9, .77), (1.65, .85), (1.1, .875), (0, .88), (-1.2, .88), (-1.75, .83), (-1.92, .77), (-2.0, .70)), roof=((1.02, .97), (.72, 1.14), (.32, 1.37), (.05, 1.465), (-.4, 1.50), (-1.1, 1.465), (-1.45, 1.40), (-1.68, 1.22), (-1.90, 1.02)),
             cab=(-1.90, 1.02), wx=(.22, .93), bx=(-1.82, -1.50), sides=((-.24, .78), (-1.02, -.34), (-1.36, -1.10)), doors=((-.29, .76), (-1.02, -.29)), trunk=None, seats=((-.08, 2), (-.95, 2)), inset=.07)
PICKUP = dict(SUV, xF=2.85, xR=-2.95, axF=1.92, axR=-1.75, H=1.86, W=.99, tyre=.39, arch=.45, deck=((2.85, .84), (2.78, 1.0), (2.55, 1.08), (2.0, 1.15), (1.35, 1.18), (0, 1.17), (-.9, 1.18), (-2.8, 1.20), (-2.95, 1.17)), plan=((2.85, .84), (2.7, .93), (2.4, .975), (0, .985), (-2.7, .985), (-2.95, .93)),
              roof=((1.42, 1.16), (1.14, 1.36), (.74, 1.67), (.50, 1.80), (.1, 1.855), (-.45, 1.84), (-.72, 1.78), (-.88, 1.50), (-1.0, 1.16)), cab=(-1.0, 1.42), wx=(.65, 1.33), bx=(-.94, -.78), sides=((.18, 1.16), (-.60, .08)), doors=((.12, 1.14), (-.64, .12)), seats=((.32, 2), (-.42, 2)), rails=False, deckopen=(-2.82, -1.06), r=.08)
VAN = dict(xF=2.85, xR=-2.85, axF=1.95, axR=-1.55, H=2.28, W=1.0, tyre=.35, arch=.40, deck=((2.85, .74), (2.80, .92), (2.6, 1.03), (2.2, 1.13), (1.8, 1.20), (0, 1.2), (-2.75, 1.2), (-2.85, 1.2)), plan=((2.85, .78), (2.72, .88), (2.4, .955), (1.8, .99), (-2.7, 1.0), (-2.85, .97)),
           roof=((2.30, 1.12), (2.0, 1.36), (1.55, 1.79), (1.25, 2.06), (.95, 2.20), (.3, 2.265), (-1.5, 2.265), (-2.65, 2.22), (-2.79, 2.15), (-2.85, 2.04)), cab=(-2.85, 2.30), wx=(1.36, 2.20), bx=None, sides=((.98, 2.02),), doors=((.90, 1.98),), trunk=None, seats=((1.0, 2),), inset=.02, tumble=.08, rc=.15, pillar_black=False, crown=.02, rbow=-.0, endcap=True, grille='tall', fin=.5, hood_v=2.10, r=.09)
MINIVAN = dict(SUV, xF=2.50, xR=-2.50, axF=1.55, axR=-1.50, H=1.76, W=.97, tyre=.345, arch=.39, deck=((2.50, .72), (2.42, .86), (2.2, .95), (1.75, 1.03), (1.3, 1.07), (0, 1.05), (-2.2, 1.08), (-2.42, 1.07), (-2.5, 1.0)), plan=((2.50, .74), (2.35, .86), (2.0, .94), (1.4, .965), (-1.7, .965), (-2.25, .92), (-2.42, .87), (-2.5, .80)),
               roof=((1.42, 1.04), (1.05, 1.27), (.60, 1.55), (.28, 1.69), (-.3, 1.75), (-1.6, 1.735), (-2.0, 1.68), (-2.24, 1.42), (-2.42, 1.08)), cab=(-2.42, 1.42), wx=(.46, 1.30), bx=(-2.35, -2.06), sides=((.10, 1.12), (-1.05, .0), (-1.98, -1.15)), doors=((.05, 1.10), (-1.08, .05)), clad=False, rails=False, seats=((.25, 2), (-.75, 2), (-1.55, 3)))
TAXI_SUV = dict(SUV, H=1.80, roof=tuple((x, z + (.09 if z > 1.2 else .03)) for x, z in SUV['roof']), clad=False, rails=False, grille='wide')

def taxi_bits(b, Gp, P, g, v):
    """roof lamp, medallion number, side markings"""
    num = ('5H72', '8K14', '3Y96', '6N31', '2T58', '9B05', '4W63', '7L20', '1D87')[v % 9]; x = (g.wx[0] - .32); p = at(Gp, x, 3); z = p[2] - .01
    b.box((x - .10, -.30, z), (x + .10, .30, z + .035), 'veh_trim', .01); b.box((x - .075, -.26, z + .03), (x + .075, .26, z + .17), 'veh_taxi_lit' if v % 2 else 'veh_taxi_off', .025)
    for d, q in (('F', .079), ('B', -.079)): text(b, num, face(x + q, 0, z + .10, d), .085, 'veh_gap')
    for q in (.21, -.21): b.box((x - .08, q - .035, z + .035), (x + .08, q + .035, z + .165), 'veh_marker', .02)
    if v % 3 != 0: p = at(Gp, g.wx[0] - .78, 2.6); text(b, num, face(g.wx[0] - .78, 0, p[2] + .015, 'T'), .22, 'veh_gap', 1.0, .03, .10)
    if v % 3 == 0:             # ad-topper, the wedge every second cab carries
        x -= .62; b.box((x - .42, -.10, z + .02), (x + .42, .10, z + .05), 'veh_trim'); [b.add([[x - .42, s * .15, z + .05], [x + .42, s * .15, z + .05], [x + .42, s * .05, z + .37], [x - .42, s * .05, z + .37]], [0, 1, 2, 3] if s < 0 else [3, 2, 1, 0], 'veh_black') for s in (1, -1)]
        for s in (1, -1): b.add([[x - .39, s * .147, z + .08], [x + .39, s * .147, z + .08], [x + .39, s * .064, z + .345], [x - .39, s * .064, z + .345]], [0, 1, 2, 3] if s < 0 else [3, 2, 1, 0], ('veh_cream', 'veh_blue', 'veh_red')[v % 3])
        b.box((x - .43, -.055, z + .365), (x + .43, .055, z + .385), 'veh_alu'); [b.add([[q, -.155, z + .04], [q, .155, z + .04], [q, .055, z + .375], [q, -.055, z + .375]], [0, 1, 2, 3] if q > x else [3, 2, 1, 0], 'veh_white') for q in (x - .425, x + .425)]
    for d, s in (('L', 1), ('R', -1)):
        y = at(P, -.55, .62); text(b, 'TAXI', face(.30, s * (y[1] + .016), y[2], d), .17, 'veh_gap', 1.05, .03); text(b, num, face(-.62, s * (y[1] + .016), y[2], d), .12, 'veh_gap'); b.quad(*[(x, s * (y[1] + .015), z) for x, z in ((-1.02, .42), (.78, .42), (.78, .47), (-1.02, .47))][::s * -1 or 1], 'veh_gap')

def k_sedan(b, v):
    s = dict(SEDAN); s.update([{}, dict(pano=(-.62, .02), tail='bar', plates='JRB 4471'), dict(H=1.43, grille='tall', smat='veh_int_tan', plates='KLM 8812')][v % 3]); P, Gp, g = car(b, s)
def k_taxi(b, v): P, Gp, g = car(b, dict(SEDAN, smat='veh_int_grey', driver=('veh_cloth_b', 'veh_cloth_a', 'veh_cloth_c')[v % 3], plates='%d%sY%d' % (3 + v, 'HKNT'[v % 4], 11 + 7 * v))); taxi_bits(b, Gp, P, g, v)
def k_taxi_suv(b, v): P, Gp, g = car(b, dict(TAXI_SUV, smat='veh_int_grey', driver=('veh_cloth_a', 'veh_cloth_c', 'veh_cloth_b')[v % 3], plates='%d%sY%d' % (5 + v, 'BWLP'[v % 4], 23 + 9 * v))); taxi_bits(b, Gp, P, g, v + 5)
def k_suv(b, v): car(b, dict(SUV, **[dict(), dict(pano=(-1.0, .02), rails=False, clad=False, tail='bar', plates='HVD 2069'), dict(H=1.71, smat='veh_int_tan', plates='GTR 5530')][v % 3]))
def k_hatch(b, v): car(b, dict(HATCH, **[dict(), dict(pano=(-.75, .0), smat='veh_int_tan', plates='LCE 3098')][v % 2]))
def k_minivan(b, v): car(b, dict(MINIVAN, plates='JHN 6640'))
def k_police(b, v):
    P, Gp, g = car(b, dict(TAXI_SUV, plates='4471 26', fin=False)); x = g.wx[0] - .30; z = at(Gp, x, 3)[2]
    b.box((x - .13, -.56, z + .015), (x + .13, .56, z + .05), 'veh_trim', .01); b.box((x - .12, -.55, z + .05), (x + .12, -.12, z + .14), 'veh_police_b', .03); b.box((x - .12, .12, z + .05), (x + .12, .55, z + .14), 'veh_police_r', .03); b.box((x - .11, -.11, z + .05), (x + .11, .11, z + .13), 'veh_lens', .02)
    text(b, '2614', face(-.75, 0, at(Gp, -.75, 2.6)[2] + .016, 'T'), .36, 'veh_navy', 1, .04, .10)
    for s, d in ((1, 'L'), (-1, 'R')):
        for v0, v1, m in ((.50, .62, 'veh_blue'), (.66, .70, 'veh_blue')): patch(b, P, -2.0, 1.9, v0, v1, .006, m, 40, 1, s)
        y = at(P, -.2, .86); text(b, 'PATROL', face(-.25, s * (y[1] + .02), y[2] - .02, d), .13, 'veh_navy')
    b.box((g.xF + .10, -.45, .42), (g.xF + .20, -.38, .95), 'veh_trim', .02); b.box((g.xF + .10, .38, .42), (g.xF + .20, .45, .95), 'veh_trim', .02); b.box((g.xF + .12, -.55, .60), (g.xF + .18, .55, .67), 'veh_trim', .02)
def k_pickup(b, v):
    P, Gp, g = car(b, dict(PICKUP, plates='74 118 KD')); x0, x1 = g.deckopen; y = .86; zt = 1.20; b.box((x0, -y, .70), (x1, y, .74), 'veh_trim')
    for k in np.arange(-.78, .8, .12): b.box((x0, k - .03, .74), (x1, k + .03, .752), 'veh_trim')
    for s in (1, -1): b.box((x0, s * (y - .03), .72), (x1, s * y, zt - .03), 'veh_paint'); b.box((x0 - .08, s * (y - .05), zt - .02), (x1 + .04, s * .945, zt + .012), 'veh_trim', .006); b.box((g.axR - .48, s * (y - .24), .74), (g.axR + .48, s * y, .98), 'veh_trim', .05)
    b.box((x1 - .02, -y, .72), (x1, y, zt), 'veh_paint'); b.box((x0, -y, .72), (x0 + .03, y, zt), 'veh_paint'); b.box((x0 - .10, -y, zt - .02), (x0 + .03, y, zt + .012), 'veh_trim', .006)
    if v % 2 == 0: b.box((x1 - .50, -.84, zt - .12), (x1 - .04, .84, zt + .16), 'veh_alu', .02); b.box((x1 - .52, -.86, zt + .15), (x1 - .02, .86, zt + .18), 'veh_alu', .008)
    r = rng(('pk', v)); [b.beam((x0 + .1, yy, .80 + k * .05), (x1 - .62, yy + r.normal(0, .06), .80 + k * .05), .14, .04, 'veh_ply') for k, yy in enumerate((-.4, -.22, -.35))]; b.box((-2.6, .1, .75), (-2.0, .65, 1.08), 'veh_blue', .03); b.cyl((-1.75, .42, .75), (-1.75, .42, 1.12), .16, 'veh_white', 14); b.tube([(x0 + .2, -.7, .8), (-1.9, -.72, .82), (-1.4, -.66, .84)], .05, 'veh_marker', 8)

def panel_lines(b, P, xs, v0, v1, w=.012): [line(b, P, [(x, v0), (x, v1)], w) for x in xs]
def k_van(b, v):
    P, Gp, g = car(b, dict(VAN, plates='%d%d %sV' % (48 + v, 203 + 31 * v, 'MJP'[v % 3]))); W1 = 1.0
    for y in np.linspace(-.68, .68, 6): xs = np.linspace(-2.6, .55, 14); z = [at(Gp, x, 3 - abs(y) / .80)[2] for x in xs]; b.add(np.vstack([np.c_[xs, np.full(14, y + o), np.array(z) + h] for o, h in ((-.045, -.004), (-.03, .016), (.03, .016), (.045, -.004))]).reshape(4, 14, 3).transpose(1, 0, 2).reshape(-1, 3), faces(14, 4), 'veh_paint', None, .5, True)
    panel_lines(b, Gp, (-.45, .82), 0, 1.9); panel_lines(b, P, (-.45, .82), .1, 2); line(b, P, [(-2.75, 1.0), (.82, 1.0)], .022, 'veh_trim'); line(b, P, [(-2.78, .42), (-2.0, .42)], .08, 'veh_trim', .012); line(b, P, [(-1.10, .42), (1.50, .42)], .08, 'veh_trim', .012)
    for x0, x1 in ((-2.6, -.55), (-.35, .72)): line(b, Gp, [(x0, .12), (x1, .12), (x1, .86), (x0, .86), (x0, .12)], .03, 'veh_paint', .010)
    b.box((-2.875, -.006, .55), (-2.80, .006, 2.12), 'veh_gap'); [b.box((-2.868, y - .28, 1.30), (-2.80, y + .28, 1.86), 'veh_black', .02) for y in (-.42, .42)]; b.box((-2.90, .05, 1.02), (-2.84, .30, 1.06), 'veh_trim', .01)
    for s in (1, -1): b.box((-2.87, s * .86, 1.0), (-2.80, s * .98, 1.62), 'veh_tail', .015); mirror(b, 1.95, .98, 1.22, s, 'veh_trim', 1.5); b.box((-2.88, s * .70, .60), (-2.86, s * .90, .66), 'veh_tail')
    b.box((-2.86, -.12, 2.10), (-2.83, .12, 2.14), 'veh_stop'); b.box((-3.00, -.85, .44), (-2.84, .85, .52), 'veh_trim', .02)
    if v % 3 == 1:              # trade van: rack, ladders, pipe tube
        for x in (-2.3, -1.0, .3): b.beam((x, -.86, 2.40), (x, .86, 2.40), .05, .03, 'veh_alu'); [b.beam((x, s * .84, 2.14), (x, s * .84, 2.41), .04, .03, 'veh_alu') for s in (1, -1)]
        for y in (-.55, -.17): b.beam((-2.7, y, 2.45), (.75, y, 2.45), .03, .075, 'veh_yellow')
        [b.beam((x, -.55, 2.45), (x, -.17, 2.45), .03, .03, 'veh_alu') for x in np.arange(-2.6, .7, .28)]; b.cyl((-2.5, .55, 2.48), (.6, .55, 2.48), .065, 'veh_white', 12); b.beam((-2.4, .30, 2.44), (.4, .34, 2.44), .14, .05, 'veh_ply')
    else: b.cyl((-1.2, .0, 2.25), (-1.2, 0, 2.36), .17, 'veh_alu', 16, .15); b.cyl((-1.2, 0, 2.36), (-1.2, 0, 2.40), .21, 'veh_alu', 16, .06)
    if v % 3 != 1:
        t, m = (('ROSETTI BAKERY', 'veh_red'), None, ('NORTHLINE COURIER', 'veh_blue'))[v % 3]
        for s, d in ((1, 'L'), (-1, 'R')): q = at(Gp, -1.5, .5); text(b, t, face(-1.1, s * (q[1] + .035), q[2], d) @ R(-4, 'x'), .20, m, 1.0, .025); patch(b, P, -2.5, .6, .80, .92, .006, m, 20, 1, s)

# ================================================================= trucks and buses
def big_box(b, x0, x1, W, z0, z1, side, roofm, r=.05, ribs=.61, art=None, rear='door'):
    """cargo body: skins, extrusions, roof bows, rivets, roll-up door"""
    b.box((x0, -W, z0), (x1, W, z1), side, .02); e = 'veh_alu'
    for s in (1, -1):
        b.box((x0 - .01, s * (W - .05), z1 - .07), (x1 + .01, s * (W + .015), z1 + .012), e, .01); b.box((x0 - .01, s * (W - .05), z0 - .10), (x1 + .01, s * (W + .015), z0 + .07), e, .01)
        for x in (x0, x1): b.box((x - .035 if x == x1 else x - .012, s * (W - .05), z0), (x + .012 if x == x1 else x + .035, s * (W + .016), z1), e, .008)
        for x in np.arange(x0 + .6, x1 - .3, .605): b.box((x - .012, s * W, z0 + .07), (x + .012, s * (W + .007), z1 - .07), side)
        for x in np.arange(x0 + .2, x1, 1.2): b.box((x - .05, s * (W + .014), z0 - .06), (x + .05, s * (W + .022), z0 - .025), 'veh_marker' if abs(x - x1) < 1.3 else 'veh_red')
    b.box((x0 + .03, -W + .05, z1 - .01), (x1 - .03, W - .05, z1 + .006), roofm)
    for x in np.arange(x0 + .3, x1 - .1, ribs): b.box((x - .022, -W + .06, z1 + .005), (x + .022, W - .06, z1 + .024), roofm, .008); [b.cyl((x, y, z1 + .02), (x, y, z1 + .029), .012, e, 6) for y in (-W + .12, W - .12)]
    if rear == 'door':
        b.box((x0 - .02, -W + .07, z0), (x0, W - .07, z1 - .12), 'veh_white'); [b.box((x0 - .026, -W + .07, z), (x0 - .018, W - .07, z + .012), 'veh_gap') for z in np.arange(z0 + .30, z1 - .2, .33)]
        b.box((x0 - .06, -.12, z0 + .10), (x0 - .02, .12, z0 + .16), 'veh_steel', .01); [b.box((x0 - .035, y - .05, z1 - .075), (x0 - .01, y + .05, z1 - .03), 'veh_tail') for y in (-.25, 0, .25, -W + .12, W - .12)]
def truck_tail(b, x0, W, zf, rr, tyre=.50):
    for y in (-.42, .42): b.box((x0 + .05, y - .04, zf - .28), (4.0 if x0 < -4 else 2.9, y + .04, zf - .10), 'veh_under')
    b.box((x0 - .08, -W + .05, .48), (x0 + .03, W - .05, .62), 'veh_steel', .02); [b.box((x0 - .04, y - .04, .50), (x0 + .02, y + .04, zf - .1), 'veh_under') for y in (-.55, .55)]; b.box((x0 - .02, -W + .10, zf - .22), (x0 + .02, W - .10, zf - .10), 'veh_steel')
    for s in (1, -1):
        b.box((x0 - .05, s * (W - .42), zf - .22), (x0 - .01, s * (W - .14), zf - .10), 'veh_tail', .01); b.box((x0 - .052, s * (W - .52), zf - .21), (x0 - .01, s * (W - .43), zf - .11), 'veh_ind_l' if s > 0 else 'veh_ind_r', .01)
        b.box((rr - .70, s * (W - .62), .18), (rr - .68, s * (W - .04), zf - .12), 'veh_tyre'); b.box((rr - .56, s * (W - .62), zf - .13), (rr + .56, s * (W - .02), zf - .10), 'veh_under')
    b.box((.2, W - .55, .45), (1.3, W - .05, .92), 'veh_steel', .04); b.box((-.2, -W + .08, .45), (.7, -W + .5, .85), 'veh_trim', .03); plate(b, x0 - .06, zf - .30, 'B', 'XK 4420')
CAB = dict(xF=1.55, xR=-1.15, axF=.72, axR=-9, H=2.35, W=1.02, tyre=.47, arch=.54, deck=((1.55, .98), (1.50, 1.20), (1.35, 1.31), (.95, 1.39), (.65, 1.42), (-1.15, 1.42)), plan=((1.55, .86), (1.40, .95), (1.1, 1.01), (-1.15, 1.02)),
           roof=((.95, 1.38), (.75, 1.62), (.48, 1.98), (.28, 2.20), (0, 2.32), (-.7, 2.34), (-1.02, 2.29), (-1.15, 2.15)), cab=(-1.15, .95), wx=(.35, .87), bx=(-9, -8), sides=((-.50, .72),), doors=((-.58, .70),), trunk=None, seats=((-.30, 2),), inset=.03, tumble=.10, rc=.14, pillar_black=False, grille='tall', fin=False, mirrors=False, r=.10, bow=.14, rbow=0, back_glass=False, endcap=True)
def truck_cab(b, x, v):
    b.M = T(x, 0, 0); s = dict(CAB); s['bx'] = None; P, Gp, g = car(b, s)
    for q in (1, -1): b.box((.42, q * 1.10, 1.55), (.56, q * 1.32, 2.05), 'veh_trim', .03); b.beam((.55, q * .98, 1.60), (.50, q * 1.15, 1.62), .03, .03, 'veh_chrome'); b.beam((.45, q * .95, 2.0), (.50, q * 1.15, 1.98), .03, .03, 'veh_chrome'); b.box((-.35, q * .9, .38), (.12, q * 1.06, .46), 'veh_alu', .01)
    b.box((1.50, -1.0, .44), (1.70, 1.0, .68), 'veh_chrome' if v % 2 else 'veh_trim', .05); [b.box((-.02, y - .06, 2.335), (.06, y + .06, 2.39), 'veh_marker', .015) for y in (-.7, -.2, 0, .2, .7)]; b.M = None
def k_box(b, v):
    """box truck 7.6 m. variants: art / plain / reefer"""
    x0, x1 = -3.8, 1.35; W = 1.20; zf, zt = 1.02, 3.35; truck_cab(b, 2.25, v); big_box(b, x0, x1, W, zf, zt, 'veh_white', 'veh_roofwhite'); truck_tail(b, x0, W, zf, -2.15); b.box((x0, -.5, .7), (2.6, .5, .95), 'veh_under')
    t, sub, m, m2 = (('BIG ORCHARD', 'FRESH PRODUCE DAILY', 'veh_green', 'veh_yellow'), ('HUDLOW', 'MOVING + STORAGE', 'veh_blue', 'veh_red'), ('COLDHAUL', 'FROZEN FOODS', 'veh_navy', 'veh_blue'))[v % 3]
    for s, d in ((1, 'L'), (-1, 'R')):
        y = s * (W + .010); q = [(x0 + .1, y, 1.15), (x1 - .1, y, 1.15), (x1 - .1, y, 1.55), (x0 + .1, y, 1.40)]; b.quad(*(q if s < 0 else q[::-1]), m); q = [(x0 + .1, y, 1.47), (x1 - .1, y, 1.62), (x1 - .1, y, 1.70), (x0 + .1, y, 1.55)]; b.quad(*(q if s < 0 else q[::-1]), m2)
        text(b, t, face(-1.2, y + s * .004, 2.55, d), .48, m, 1.0, .03); text(b, sub, face(-1.2, y + s * .004, 2.05, d), .18, m2)
    text(b, t, face(x0 - .030, 0, 2.6, 'B'), .22, m, 1.0, .03); text(b, '%d' % (412 + v), face(-1.2, 0, zt + .030, 'T'), .5, m, 1, .03)
    if v % 3 == 2: b.box((x1, -.82, 2.45), (x1 + .50, .82, 3.30), 'veh_white', .05); b.box((x1 + .06, -.70, 3.29), (x1 + .44, .70, 3.315), 'veh_trim'); [b.cyl((x1 + .25, y, 3.31), (x1 + .25, y, 3.33), .15, 'veh_gap', 18) for y in (-.35, .35)]
def k_cargo(b, v):
    """11 m orange curtain/container truck"""
    x0, x1 = -5.5, 3.05; W = 1.25; zf, zt = 1.10, 3.60; truck_cab(b, 3.95, 1); big_box(b, x0, x1, W, zf, zt, 'veh_orange', 'veh_orange', ribs=.30); truck_tail(b, x0, W, zf, -3.4); b.box((x0, -.5, .7), (3.6, .5, 1.0), 'veh_under')
    for s, d in ((1, 'L'), (-1, 'R')):
        for x in np.arange(x0 + .25, x1 - .1, .30): b.box((x - .05, s * W, zf + .1), (x + .05, s * (W + .028), zt - .10), 'veh_orange', .008)
        b.box((x0 + 2.0, s * W, 2.0), (x0 + 6.5, s * (W + .034), 2.85), 'veh_orange'); text(b, 'MERIDIAN', face(-1.25, s * (W + .040), 2.50, d), .46, 'veh_cream', 1, .03); text(b, 'ROAD + RAIL', face(-1.25, s * (W + .040), 2.16, d), .16, 'veh_cream')
def coach(b, x0, x1, W, zt, r, win, wz, mats, doors=(), axles=(), arch=.56, fw=(1.15, 2.75), rw=(1.75, 2.6), zsill=.34, crown=.05, rnd=.5):
    """bus shell. win [(x0,x1)] side window bays, wz (z0,z1)"""
    side, roof, pill = mats; zd = lambda x: np.full_like(x, zt); wd = pch((x0, W - .05), (x0 + .10, W - .01), (x0 + .3, W), (x1 - .5, W), (x1 - .15, W - .05), (x1, W - .14)); P = section(zd, wd, lambda x: np.full_like(x, zsill), r, (.03, .0), crown, [(a, .48, arch) for a in axles], crease=0)
    hz = lambda z: (z - zsill) / (zt - r - zsill); v0, v1 = hz(wz[0]), hz(wz[1]); vs = np.unique(np.r_[VS, v0, v1, v0 - .04, min(v1 + .03, 1)]); ks = [k for q in win for k in q] + [k for q in doors for k in q[:2]] + [a + arch * k for a in axles for k in (-1.003, -1, -.97, -.9, -.75, -.5, -.25, 0, .25, .5, .75, .9, .97, 1, 1.003)]
    def z_of(v): return zsill + np.clip(v, 0, 1) * (zt - r - zsill)
    def mf(x, v):
        a = np.abs(v); m = np.full(len(x), side, object); m[a > 1.35] = roof; band = (a > v0 - .04) & (a < min(v1 + .03, 1)) & (x > min(q[0] for q in win) - .06) & (x < max(q[1] for q in win) + .06); m[band] = pill
        ar = np.zeros(len(x), bool)
        for c in axles: ar |= abs(x - c) < arch * 1.001
        for q0, q1 in win: m[(a > v0) & (a < v1) & (x > q0) & (x < q1) & ~((v < 0) & np.any([(x > d[0] - .01) & (x < d[1] + .01) for d in doors] + [np.zeros(len(x), bool)], axis=0))] = ''
        for d0, d1 in doors: m[(v < 0) & (a > .06) & (a < .97) & (x > d0) & (x < d1)] = 'veh_black'
        return m.astype(str)
    loft(b, P, stations(x0, x1, .30, ks + [x0 + .06, x0 + .14, x1 - .06, x1 - .14, x1 - .3]), mf, vs, rnd)
    def cm(zw, s0): return lambda v, s: np.where((z_of(v) > zw[0]) & (z_of(v) < zw[1]) & (np.abs(s) < s0) & (v < 1), 'veh_black', np.where(v > 1.35, roof, side))
    vv = np.unique(np.r_[vs, hz(fw[0]), min(hz(fw[1]), .999), hz(rw[0]), min(hz(rw[1]), .999)]); cap(b, P, x1, 1, .16, cm(fw, .93), vv); cap(b, P, x0, -1, .05, cm(rw, .80), vv)
    for k, (q0, q1) in enumerate(win):
        for sg in (1, -1):
            iv = [(q0, q1)]
            for d in (doors if sg < 0 else ()): iv = [p for a, c in iv for p in ((a, min(c, d[0])), (max(a, d[1]), c)) if p[1] - p[0] > .02]
            for a, c in iv:
                patch(b, P, a, c, v0, v1, -.012, 'veh_glass_tint', 2, 4, sg)
                if c - a > .4: line(b, P, [(a + .02, v0 + .72 * (v1 - v0)), (c - .02, v0 + .72 * (v1 - v0))], .025, 'veh_trim', .004, sg)
    for d0, d1 in doors:
        for x in (d0, (d0 + d1) / 2, d1): line(b, P, [(x, .07), (x, .96)], .035, 'veh_trim', .006, -1)
        for x in ((d0 * 3 + d1) / 4, (d0 + d1 * 3) / 4): patch(b, P, x - .20, x + .20, .10, .92, .008, 'veh_glass_tint', 1, 4, -1)
    b.box((x0 + .2, -W + .06, zsill + .02), (x1 - .25, W - .06, .46), 'veh_under'); b.box((x0 + .12, -W + .05, 1.02 if len(doors) == 0 else .78), (x1 - .3, W - .05, (1.02 if len(doors) == 0 else .78) + .03), 'veh_int_grey'); b.box((x0 + .3, -W + .55, zt - .12), (x1 - .5, W - .55, zt - .08), 'veh_cabin')
    return P
def k_bus(b, v):
    """12.4 m low-floor city bus: white roof, long pods, hatches, vents"""
    x0, x1, W, zt = -6.2, 6.2, 1.275, 3.02; ax = (3.55, -2.75); bays = [(x0 + .55 + i * 1.36, x0 + .55 + i * 1.36 + 1.28) for i in range(8)] + [(x0 + .55 + 8 * 1.36, 5.85)]
    P = coach(b, x0, x1, W, zt, .24, bays, (1.28, 2.50), ('veh_white', 'veh_roofwhite', 'veh_black'), ((4.55, 5.80), (-.55, .75)), ax); r = rng(('bus', v))
    patch(b, P, x0 + .05, x1 - .25, .02, .10, .006, 'veh_navy', 60, 1); patch(b, P, x0 + .05, x1 - .3, .30, .335, .006, 'veh_blue', 60, 1); patch(b, P, x0 + .05, x1 - .3, .355, .37, .006, 'veh_yellow', 60, 1)
    z = zt + .035
    for a, c, h, w in ((3.1, 2.05, .14, .86), (-.35, 2.25, .17, .90), (-4.25, 2.30, .22, .94)):     # roof units, each in its own dark shadow gap
        b.box((a - c/2 - .05, -w - .05, zt - .03), (a + c/2 + .05, w + .05, z + .012), 'veh_trim', .01); b.box((a - c/2, -w, z), (a + c/2, w, z + h), 'veh_roofwhite', .045); b.box((a - c/2 + .12, -w + .10, z + h - .002), (a + c/2 - .12, w - .10, z + h + .012), 'veh_roofwhite', .01)
        [b.cyl((a + sx * (c/2 - .07), sy * (w - .06), z + h), (a + sx * (c/2 - .07), sy * (w - .06), z + h + .008), .014, 'veh_steel', 6) for sx in (-1, -.33, .33, 1) for sy in (-1, 1)]
    for x in (-5.0, -4.25, -3.5): b.cyl((x, 0, z + .23), (x, 0, z + .250), .27, 'veh_trim', 24); b.ring((x, 0, z + .235), .30, .26, .03, 'veh_alu', 24); [b.box((-.25, -.012, 0), (.25, .012, .012), 'veh_alu', 0, T(x, 0, z + .252) @ R(45 * k)) for k in range(4)]
    for y in (-.5, .5): [b.box((-.35 + y * .8 + k * .07 - .02, y - .28, z + .18), (-.35 + y * .8 + k * .07 + .02, y + .28, z + .192), 'veh_trim') for k in range(8)]
    for x in (1.45, -2.25): b.box((x - .33, -.33, zt + .02), (x + .33, .33, zt + .085), 'veh_roofwhite', .03); b.box((x - .37, -.37, zt + .0), (x + .37, .37, zt + .045), 'veh_trim', .01); b.box((x - .08, -.02, zt + .085), (x + .08, .02, zt + .10), 'veh_red')
    b.box((4.6, -.5, zt + .02), (5.2, .5, zt + .07), 'veh_roofwhite', .02); b.cyl((5.45, .55, zt + .02), (5.45, .55, zt + .09), .07, 'veh_white', 12); b.cyl((4.42, -.6, zt), (4.42, -.6, zt + .38), .008, 'veh_gap', 5); b.box((2.0, -.72, zt + .02), (2.06, .72, zt + .045), 'veh_roofwhite')
    for x in (-5.75, -3.0, -1.55, .85, 2.0, 4.2, 5.6): b.box((x - .012, -1.02, zt + .012), (x + .012, 1.02, zt + .052), 'veh_roofwhite', .004)
    text(b, '%d' % (4821 + 37 * v), face(3.1, 0, z + .159, 'T'), .46, 'veh_navy', 1.0, .03)
    b.box((x1 + .05, -.85, 2.60), (x1 + .165, .85, 2.90), 'veh_black', .02); text(b, 'M%d  UPTOWN' % (20 + v), face(x1 + .172, 0, 2.75, 'F'), .17, 'veh_screen'); text(b, 'M%d' % (20 + v), face(x0 - .075, .65, 2.72, 'B'), .16, 'veh_screen')
    b.box((x0 - .06, -.95, .72), (x0 - .02, .95, 1.50), 'veh_trim', .01); [b.box((x0 - .068, -.9, z_), (x0 - .055, .9, z_ + .035), 'veh_black') for z_ in np.arange(.78, 1.46, .075)]
    for s in (1, -1):
        b.box((x0 - .05, s * 1.0, .80), (x0 + .06, s * 1.22, 1.50), 'veh_tail', .02); b.box((x0 - .055, s * 1.02, 1.55), (x0 + .05, s * 1.20, 1.70), 'veh_ind_l' if s > 0 else 'veh_ind_r', .02); b.box((x0 - .03, s * .95, 2.72), (x0 + .02, s * 1.10, 2.80), 'veh_tail', .01)
        b.box((x1 - .10, s * .72, .78), (x1 + .10, s * 1.08, .98), 'veh_lens', .03); b.box((x1, s * .80, .83), (x1 + .112, s * 1.0, .93), 'veh_head', .01); b.tube([(x1 - .05, s * 1.12, 2.82), (x1 + .28, s * 1.32, 2.80), (x1 + .30, s * 1.42, 2.55)], .022, 'veh_trim', 7); b.box((x1 + .24, s * 1.33, 2.12), (x1 + .34, s * 1.52, 2.58), 'veh_trim', .03)
    b.box((x1, -1.02, .36), (x1 + .20, 1.02, .70), 'veh_trim', .05); b.box((x0 - .12, -1.15, .40), (x0, 1.15, .66), 'veh_trim', .04); plate(b, x0 - .13, .55, 'B', '%d MB' % (6120 + v)); [b.beam((x1 + .20, y0, 1.22), (x1 + .20, y1, 1.60), .02, .02, 'veh_gap') for y0, y1 in ((-.1, -.65), (.1, .65))]
    for x in np.arange(-5.4, 3.0, .86):
        for y in (-.98, -.54, .54, .98):
            if not (y < 0 and -.75 < x < .9) and r.random() < .93: seat(b, x, y, .82 + .30 * (x < -3), 'veh_blue', .42, False); (r.random() < .5) and person(b, x, y, .86 + .30 * (x < -3), r.choice(['veh_cloth_a', 'veh_cloth_b', 'veh_cloth_c', 'veh_denim']), False)
    person(b, 5.35, .65, .95, 'veh_navy')
    q = ('veh_navy', 'veh_red')[v % 2]
    for s, d in ((1, 'L'), (-1, 'R')): a = (-1.9, 1.6) if s > 0 else (1.0, 3.0); y = s * 1.283; p = [(a[0], y, .62), (a[1], y, .62), (a[1], y, 1.18), (a[0], y, 1.18)]; b.quad(*(p if s < 0 else p[::-1]), q); text(b, 'SUPERDRIP', face(sum(a) / 2, y + s * .006, .95, d), .20, 'veh_white'); text(b, 'WAKE UP LOUD', face(sum(a) / 2, y + s * .006, .75, d), .09, 'veh_cream')
def k_school(b, v):
    """11.4 m conventional-nose school-type bus"""
    x0, x1, W, zt = -5.7, 3.75, 1.22, 3.02; n = 11; bays = [(x0 + .42 + i * .72, x0 + .42 + i * .72 + .64) for i in range(n)] + [(2.35, 3.45)]
    P = coach(b, x0, x1, W, zt, .30, bays, (1.72, 2.42), ('veh_paint', 'veh_paint', 'veh_black'), ((2.55, 3.50),), (-3.1,), .58, (1.65, 2.66), (1.70, 2.5), .55, .09); r = rng(('school', v))
    for z in (.95, 1.25, 1.55): k = (z - .55) / (zt - .30 - .55); patch(b, P, x0 + .05, 2.45, k - .018, k + .018, .014, 'veh_gap', 50, 1)
    for i in range(n + 2): x = x0 + .38 + i * .72; patch(b, P, x - .035, x + .035, 1.0, 3, .014, 'veh_paint', 1, 14); line(b, P, [(x, .02), (x, .98)], .02, 'veh_trim', .005)
    for x in (-3.4, 1.0): b.box((x - .42, -.36, zt + .05), (x + .42, .36, zt + .17), 'veh_roofwhite', .04); b.box((x - .46, -.40, zt + .05), (x + .46, .40, zt + .11), 'veh_trim', .01)
    b.cyl((-4.9, 0, zt + .08), (-4.9, 0, zt + .22), .07, 'veh_lens', 12); text(b, '%d' % (317 + 12 * v), face(-1.2, 0, zt + .096, 'T'), .62, 'veh_gap', 1.0, .03, .115)
    patch(b, P, x1 - .55, x1 - .04, 2.1, 3, .02, 'veh_white', 5, 6)
    for x, d, q in ((x1 + .10, 'F', 1), (x0 - .07, 'B', -1)): b.box((x - .10 * q, -.72, 2.68), (x + .03 * q, .72, 2.94), 'veh_paint', .02); text(b, 'SCHOOL BUS', face(x + .036 * q, 0, 2.81, d), .18, 'veh_gap', 1.0, .03); [b.cyl((x - .08 * q, y, 2.80), (x + .05 * q, y, 2.80), .085, m, 14) for y, m in ((-1.0, 'veh_red'), (1.0, 'veh_red'), (-.82, 'veh_marker'), (.82, 'veh_marker'))]
    nose = dict(CAB, xF=5.72, xR=3.55, axF=4.72, axR=-99, W=1.0, deck=((5.72, 1.02), (5.66, 1.28), (5.45, 1.40), (4.6, 1.54), (3.55, 1.66)), plan=((5.72, .72), (5.55, .86), (5.2, .96), (4.6, 1.06), (3.55, 1.12)))
    zd, wd = pch(*nose['deck']), pch(*nose['plan']); N = section(zd, wd, lambda x: np.full_like(x, .52), .14, (.05, .03), .05, [(4.72, .48, .56)])
    xs = stations(3.6, 5.72, .10, [4.72 + .56 * k for k in (-1.003, -1, -.97, -.9, -.75, -.5, -.25, 0, .25, .5, .75, .9, .97, 1, 1.003)] + [5.69, 5.65, 5.59]); loft(b, N, xs, lambda x, v: np.full(len(x), 'veh_paint')); cap(b, N, 5.72, 1, .07, lambda v, s: np.where((v > .15) & (v < .95) & (abs(s) < .62), 'veh_trim', 'veh_paint'))
    line(b, N, [(3.8, 1.0), (5.5, 1.0)], .014); line(b, N, [(3.95, 2.3), (5.4, 2.35)], .05, 'veh_paint', .012); [b.box((5.76, -.50, z), (5.80, .50, z + .03), 'veh_chrome') for z in np.arange(.72, 1.15, .08)]; patch(b, N, 3.95, 5.40, 2.36, 3, .004, 'veh_black', 10, 5)
    for s in (1, -1):
        b.cyl((5.60, s * .62, 1.0), (5.82, s * .62, 1.0), .115, 'veh_chrome', 16); b.cyl((5.80, s * .62, 1.0), (5.835, s * .62, 1.0), .085, 'veh_head', 14); b.box((5.5, s * .80, .92), (5.66, s * .92, 1.06), 'veh_ind_l' if s > 0 else 'veh_ind_r', .02); b.tube([(5.35, s * .82, 1.45), (5.75, s * 1.02, 1.85)], .014, 'veh_trim', 6); ell(b, (5.80, s * 1.05, 1.88), (.07, .12, .16), 'veh_trim'); b.tube([(3.7, s * 1.18, 2.5), (3.95, s * 1.45, 2.45)], .02, 'veh_trim', 6); b.box((3.90, s * 1.36, 1.85), (3.98, s * 1.56, 2.50), 'veh_trim', .03)
        b.box((x0 - .05, s * .92, 1.50), (x0 + .02, s * 1.10, 1.66), 'veh_tail', .02); b.box((x0 - .05, s * .92, 1.28), (x0 + .02, s * 1.10, 1.42), 'veh_ind_l' if s > 0 else 'veh_ind_r', .02); b.box((-3.1 - .62, s * .62, .15), (-3.1 - .60, s * 1.15, .7), 'veh_tyre')
        for d, t in (('L' if s > 0 else 'R', 'WESTHAVEN COACH LINES'),): text(b, t, face(-1.2, s * 1.245, 1.40, d), .15, 'veh_gap')
    b.box((5.70, -1.08, .48), (5.93, 1.08, .74), 'veh_trim', .05); b.box((x0 - .16, -1.18, .50), (x0, 1.18, .74), 'veh_trim', .04); b.box((x0 - .065, -.38, .80), (x0 - .04, .38, 2.45), 'veh_paint', .01); b.box((x0 - .075, -.30, 1.72), (x0 - .06, .30, 2.36), 'veh_black', .01); plate(b, x0 - .08, 1.05, 'B', 'B%d 88' % (204 + v))
    for x in np.arange(-5.0, 2.0, .74):
        for y in (-.68, .68): b.box((x - .22, y - .46, 1.05), (x + .2, y + .46, 1.50), 'veh_int', .03); b.box((x - .26, y - .46, 1.3), (x - .16, y + .46, 2.05), 'veh_navy', .03)
    person(b, 2.9, .62, 1.25, 'veh_cloth_b'); b.box((-3, -.42, .60), (5.6, .42, .95), 'veh_under')

# ================================================================= two wheels
def tyre(b, x, r, w, rim='veh_rim', spokes=18, disc=False):
    a = np.linspace(0, 2 * pi, 29)[:-1]; m = T(x, 0, r) @ R(90, 'x'); t = w / 2; lathe(b, [(r - w, -t * .7), (r - t, -t), (r - .004, -t * .5), (r, 0), (r - .004, t * .5), (r - t, t), (r - w, t * .7), (r - w, -t * .7)], 28, 'veh_tyre', T(x, 0, r)); lathe(b, [(r - w * 1.25, -t * .6), (r - w * .9, -t * .7), (r - w * .9, t * .7), (r - w * 1.25, t * .6), (r - w * 1.25, -t * .6)], 28, rim, T(x, 0, r))
    b.cyl((x, -.05, r), (x, .05, r), .03 if not disc else .06, rim, 10)
    for k in range(spokes): q = k * 2 * pi / spokes; b.beam((x + .02 * math.cos(q), (-1)**k * .03, r + .02 * math.sin(q)), (x + (r - w) * math.cos(q), 0, r + (r - w) * math.sin(q)), .004 if not disc else .03, .004 if not disc else .02, rim)
def rider(b, hip, sho, hand, foot, knee, jacket, legs='veh_denim', helmet='veh_black', pack=None):
    """hips, shoulder centre, hands/feet/knees for both sides (x, |y|, z)"""
    hip, sho = np.array(hip, float), np.array(sho, float); m, L = frame(hip, sho, (1, 0, 0)); ell(b, (0, 0, L * .52), (.125, .185, L * .66), jacket, 14, m); ell(b, hip, (.16, .17, .12), legs, 12); d = (sho - hip) / L; h = sho + d * .13 + np.array([.07, 0, .14]); b.cyl(sho, h, .055, 'veh_skin', 8)
    ell(b, h + [0, 0, -.02], (.10, .08, .12), 'veh_skin', 12); ell(b, h + [-.01, 0, .035], (.145, .115, .115), helmet, 14)
    for s in (1, -1):
        ell(b, (sho[0], s * .15, sho[2] - .04), (.075, .085, .075), jacket, 8); a = np.array([sho[0], s * .19, sho[2] - .03]); H = np.array([hand[0], s * hand[1], hand[2]]); e = (a + H) / 2 + [-.03, s * .09, -.06]; b.tube([a, e, H], .048, jacket, 8, .08); ell(b, H, (.05, .04, .04), 'veh_int', 8); q = s if len(np.shape(knee)) == 1 else 0
        K = knee if len(np.shape(knee)) == 1 else knee[0 if s > 0 else 1]; Ft = foot if len(np.shape(foot)) == 1 else foot[0 if s > 0 else 1]; b.tube([(hip[0] + .02, s * .10, hip[2]), (K[0], s * K[1], K[2]), (Ft[0], s * Ft[1], Ft[2] + .06)], .070, legs, 9, .06); b.box((Ft[0] - .09, s * Ft[1] - .045, Ft[2]), (Ft[0] + .17, s * Ft[1] + .045, Ft[2] + .09), 'veh_int', .025)
    if pack: m2 = m @ T(-.20, 0, L * .50); b.box((-.12, -.17, -.24), (.06, .17, .22), pack, .04, m2)
def k_moto(b, v):
    tyre(b, .72, .31, .12, 'veh_rim_dark', 10, True); tyre(b, -.70, .31, .16, 'veh_rim_dark', 10, True); ell(b, (.20, 0, .80), (.30, .17, .16), 'veh_paint', 14); b.box((-.62, -.13, .70), (.0, .13, .82), 'veh_int', .05); b.box((-.35, -.16, .32), (.35, .16, .66), 'veh_steel', .05); ell(b, (-.72, 0, .80), (.22, .11, .09), 'veh_paint', 10); b.box((-.94, -.06, .74), (-.90, .06, .80), 'veh_tail', .01)
    for s in (1, -1): b.tube([(.72, s * .10, .31), (.50, s * .10, .95)], .025, 'veh_chrome', 8); b.tube([(.44, s * .05, 1.02), (.36, s * .28, 1.05), (.28, s * .38, 1.02)], .015, 'veh_chrome', 7); b.tube([(.30, s * .34, 1.04), (.36, s * .40, 1.20)], .007, 'veh_trim', 5); b.box((.34, s * .34, 1.18), (.37, s * .46, 1.26), 'veh_trim', .01)
    ell(b, (.64, 0, .88), (.10, .09, .10), 'veh_chrome', 12); ell(b, (.70, 0, .88), (.06, .07, .075), 'veh_head', 10); b.tube([(.3, -.18, .40), (0, -.22, .30), (-.75, -.24, .42)], .045, 'veh_chrome', 10); ell(b, (.72, 0, .60), (.24, .07, .05), 'veh_paint', 10); b.box((-.95, -.09, .55), (-.93, .09, .66), 'veh_cream')
    if v % 2: b.box((-1.02, -.23, .86), (-.58, .23, 1.28), 'veh_red', .04)
    rider(b, (-.22, 0, .90), (.10, 0, 1.38), (.28, .34, 1.06), (.02, .24, .34), (.22, .24, .74), ('veh_int', 'veh_cloth_c')[v % 2], 'veh_denim', ('veh_white', 'veh_black')[v % 2])
def k_cycle(b, v):
    tyre(b, .52, .34, .040, 'veh_rim_dark', 20); tyre(b, -.50, .34, .040, 'veh_rim_dark', 20); p = dict(bb=(-.06, 0, .30), st=(-.22, 0, .84), ht=(.36, 0, .84), hb=(.40, 0, .68), r=(-.50, 0, .34), f=(.52, 0, .34))
    for a, c, q in (('bb', 'st', .018), ('st', 'ht', .017), ('bb', 'hb', .021), ('ht', 'hb', .020)): b.tube([p[a], p[c]], q, 'veh_paint', 8)
    for s in (1, -1): b.tube([(-.06, s * .02, .30), (-.50, s * .06, .34)], .010, 'veh_paint', 6); b.tube([(-.22, s * .02, .78), (-.50, s * .06, .34)], .008, 'veh_paint', 6); b.tube([(.40, s * .04, .68), (.52, s * .055, .34)], .012, 'veh_paint', 6); b.tube([(.40, 0, .96), (.42, s * .24, .97), (.34, s * .29, .97)], .013, 'veh_trim', 7)
    b.tube([p['ht'], (.40, 0, .97)], .015, 'veh_trim', 7); b.tube([p['st'], (-.25, 0, .94)], .014, 'veh_chrome', 7); b.box((-.40, -.07, .93), (-.12, .07, .98), 'veh_int', .02); b.ring((-.06, -.035, .30), .09, .07, .005, 'veh_steel', 18, R(90, 'x')); b.box((-.55, -.02, .70), (-.53, .02, .74), 'veh_tail')
    f = [(-.02, .11, .14), (-.10, .11, .46)]; k = [(.20, .12, .66), (.24, .13, .84)]
    if v % 2: f, k = f[::-1], k[::-1]
    rider(b, (-.25, 0, 1.02), (.12, 0, 1.44), (.36, .27, 1.01), f, k, ('veh_cloth_b', 'veh_cloth_a', 'veh_marker')[v % 3], ('veh_denim', 'veh_int')[v % 2], ('veh_white', 'veh_black', 'veh_blue')[v % 3], (None, 'veh_red', 'veh_int')[v % 3])
    if v % 3 == 1: b.box((-.78, -.24, .78), (-.34, .24, 1.20), 'veh_green', .03); b.box((-.76, -.18, .74), (-.30, .18, .78), 'veh_trim')

# ================================================================= registry
def _d(L, W, f, r, tr, rad, tw, style, n, dual=False, H=1.5): return NS(L=L, W=W, axF=f, axR=r, track=tr, r=rad, tw=tw, style=style, variants=n, dual=dual, H=H)
KINDS = {
    'sedan': (k_sedan, _d(5.06, 1.92, 1.46, -1.36, .795, .335, .225, '5', 3)), 'taxi': (k_taxi, _d(5.06, 1.92, 1.46, -1.36, .795, .335, .225, 'M', 5)), 'hatch': (k_hatch, _d(4.20, 1.84, 1.22, -1.28, .765, .315, .205, '7', 2)),
    'suv': (k_suv, _d(4.84, 1.96, 1.45, -1.36, .815, .36, .245, '5D', 3)), 'taxi_suv': (k_taxi_suv, _d(4.84, 1.96, 1.45, -1.36, .815, .36, .245, '7', 4)), 'minivan': (k_minivan, _d(5.18, 2.0, 1.55, -1.50, .845, .345, .225, '7', 1)), 'police': (k_police, _d(4.92, 1.96, 1.45, -1.36, .815, .36, .245, '7D', 1)),
    'pickup': (k_pickup, _d(6.0, 2.08, 1.92, -1.75, .85, .39, .27, '5D', 2)), 'van': (k_van, _d(5.94, 2.08, 1.95, -1.55, .865, .35, .235, 'M', 3, H=2.3)), 'box': (k_box, _d(7.95, 2.45, 2.97, -2.15, .90, .47, .26, 'TW', 3, True, 3.4)), 'cargo': (k_cargo, _d(11.3, 2.60, 4.67, -3.4, .93, .47, .28, 'TW', 1, True, 3.7)),
    'bus': (k_bus, _d(12.75, 2.60, 3.55, -2.75, 1.08, .48, .28, 'T', 2, True, 3.3)), 'school': (k_school, _d(11.9, 2.50, 4.72, -3.1, .95, .48, .28, 'TW', 2, True, 3.2)), 'moto': (k_moto, _d(2.1, .85, .72, -.70, 0, 0, 0, None, 2, H=1.75)), 'cycle': (k_cycle, _d(1.75, .62, .52, -.50, 0, 0, 0, None, 4, H=1.8))}
_CACHE = {}
def make(kind, variant=0):
    """-> NS(body, wheel, axle, L, W, axF, axR, track, r, ...) meshes are shared datablocks"""
    fn, d = KINDS[kind]; v = variant % d.variants; key = (kind, v)
    try:
        if key in _CACHE and _CACHE[key].body.name in bpy.data.meshes: return _CACHE[key]
    except ReferenceError: _CACHE.clear()
    b = VB(f'veh_{kind}_{v}'); fn(b, v); o = NS(**vars(d)); o.body = b.mesh(f'veh_{kind}_{v}'); o.wheel = o.axle = None
    if d.style:
        n = f'wheel_{d.style}_{d.r}'; w = None
        if n not in bpy.data.meshes: w = wheel(d.r, d.tw, d.style); w.mesh(n); x = VB(n + 'ax'); m = np.array([T(0, d.track, 0), T(0, -d.track, 0) @ R(180)] + ([T(0, d.track - d.tw - .03, 0), T(0, -d.track + d.tw + .03, 0) @ R(180)] if d.dual else [])); x.stamp(w, m, False); x.cyl((0, -d.track, 0), (0, d.track, 0), .045, 'veh_under', 8); x.mesh(n + '_axle')
        o.wheel, o.axle = bpy.data.meshes[n], bpy.data.meshes[n + '_axle']
        if d.style == 'M' or d.style == '7':                      # same rim on cars of different track: separate axle mesh per track
            n2 = f'{n}_axle_{d.track}'
            if n2 not in bpy.data.meshes: w = w or wheel(d.r, d.tw, d.style); x = VB(n2); x.stamp(w, np.array([T(0, d.track, 0), T(0, -d.track, 0) @ R(180)]), False); x.mesh(n2)
            o.axle = bpy.data.meshes[n2]
    _CACHE[key] = o; return o
def _obj(name, data, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, data); coll.objects.link(o); o.parent = parent; o.location = loc; o.rotation_mode = 'XYZ'; o.rotation_euler = rot; return o
def rig(kind, coll, name, color=(.7, .7, .7), variant=0, metal=0., dirt=.4, steer=0.):
    """root empty (animate location + rotation z) > body (animate pitch y / roll x), fl, fr (z = steer, y = spin), rear (y = spin)"""
    d = make(kind, variant); root = _obj(name, None, coll); root.empty_display_size = .2; body = _obj(name + '_body', d.body, coll, root); body.color = (*color, 0); body['metal'] = float(metal); body['dirt'] = float(dirt); o = dict(root=root, body=body, d=d, fl=None, fr=None, rear=None)
    if d.wheel: a = math.radians(steer); o['fl'] = _obj(name + '_fl', d.wheel, coll, root, (d.axF, d.track, d.r), (0, 0, a)); o['fr'] = _obj(name + '_fr', d.wheel, coll, root, (d.axF, -d.track, d.r), (0, 0, a + pi)); o['rear'] = _obj(name + '_rear', d.axle, coll, root, (d.axR, 0, d.r))
    return o
_N = [0]
def put(kind, coll, matrix, color=(.7, .7, .7), variant=0, metal=0., dirt=.4, steer=0.):
    _N[0] += 1; o = rig(kind, coll, f'stand_{kind}_{_N[0]}', color, variant, metal, dirt, steer); M = Matrix(np.asarray(matrix).tolist()); o['root'].location = M.to_translation(); o['root'].rotation_euler = (0, 0, M.to_euler()[2]); return [k for k in (o['root'], o['body'], o['fl'], o['fr'], o['rear']) if k]

def build():
    """Review sheet: every kind on a grid (only used for previews of this module)."""
    c = collection('vehicles'); b = MB('floor'); b.box((-40, -60, -.1), (40, 60, 0), 'asphalt'); b.obj('floor', c); C = dict(taxi=(.80, .40, .012), taxi_suv=(.80, .34, .010), sedan=(.62, .63, .64), suv=(.015, .016, .018), hatch=(.42, .02, .015), minivan=(.25, .26, .27), police=(.75, .75, .74), pickup=(.02, .06, .18), van=(.74, .74, .72), box=(.70, .70, .68), cargo=(.75, .28, .02), school=(.80, .34, .010), moto=(.35, .02, .02), cycle=(.02, .12, .3))
    x = y = 0
    for k, (fn, d) in KINDS.items():
        for v in range(d.variants):
            put(k, c, T(x * 3.4 - 17, -y * 8 + 12, 0) @ R(90), C.get(k, (.7, .7, .7)), v, .8 if k in ('sedan', 'minivan', 'suv') else 0, .4); x += 1
            if x > 10: x = 0; y += 1 + (y == 2)
