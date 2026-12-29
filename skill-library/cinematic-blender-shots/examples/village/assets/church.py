"""The village church: plastered nave under deep snow, a square tower with belfry openings and clock, a tall shingled spire with snow on its weather side."""
from lib.core import *
from lib import valley as V
from assets import houses as Q


def arch(b, m, w, h, d=.28, seg=9, mat='win', frame='limestone'):
    """round-headed window, sill centre at the origin of m, facing -y"""
    a = np.linspace(0, np.pi, seg); P = np.vstack([[[-w/2, 0], [w/2, 0]], np.c_[np.cos(a)*w/2, h-w/2+np.sin(a)*w/2]]); k = b.r.random()
    uv = np.stack([P[:, 0]/w+.5, P[:, 1]/h], -1)[None]; b.add((np.c_[P[:, 0], np.full(len(P), -.03), P[:, 1]]) @ m[:3, :3].T + m[:3, 3], np.arange(len(P))[None], mat, uv, k)
    n = len(P)
    for i in range(n):
        p, q = P[i], P[(i+1) % n]; c = np.array([0, h*.45]); o = lambda z, s: c + (z-c)*(1 + s/np.maximum(np.linalg.norm(z-c), .1)); Q4 = [p, q, o(q, .20), o(p, .20)]
        Q.slab(b, [(m @ [*(x[0], -.14, x[1]), 1])[:3] for x in Q4], m[:3, 1]*.16, frame, k)
    if mat == 'win':
        for x in np.linspace(-w/2, w/2, 4)[1:-1]: b.box((x-.025, -.07, 0), (x+.025, -.02, h-w*.2), 'iron', 0, m)
        for z in np.arange(.5, h-w*.3, .55): b.box((-w/2, -.07, z), (w/2, -.02, z+.035), 'iron', 0, m)


def build():
    c = collection('church'); x, y, Lh, yaw = V.CHURCH; z = min(V.H(x+a, y+q) for a in (-8, 0, 8) for q in (-8, 0, 8)); W0 = T(x, y, z) @ R(yaw); b = MB('church'); r = rng('church')
    L, W, H, p = 19., 9.6, 8.2, math.radians(52); zr = H + W/2*math.tan(p)
    b.box((-L/2, -W/2, -4), (L/2, W/2, H), 'plaster_white', .05); b.box((-L/2-.15, -W/2-.15, -4), (L/2+.15, W/2+.15, .9), 'limestone', .04); b.box((-L/2-.14, -W/2-.14, H-.35), (L/2+.14, W/2+.14, H), 'limestone', .05)
    for s in (-1, 1):                                                                              # gable walls
        V3 = np.array([(s*L/2, -W/2, H), (s*L/2, W/2, H), (s*L/2, 0, zr-.15)]); b.add(np.vstack([V3, V3-[s*.5, 0, 0]]), [0, 1, 2] if s > 0 else [2, 1, 0], 'plaster_white')
        for k in range(5):
            X = -L/2 + 2.1 + k*(L-4.2)/4; m = T(X, s*W/2, 2.6) @ R(0 if s < 0 else 180); arch(b, m, 1.25, 4.2)
            if k < 4: q = X + (L-4.2)/8; b.box((q-.35, s*W/2, -3), (q+.35, s*(W/2+.95), 4.6), 'plaster_white', .04); b.box((q-.38, s*W/2, 4.6), (q+.38, s*(W/2+.55), 6.4), 'plaster_white', .04); b.box((q-.42, s*W/2, 4.6), (q+.42, s*(W/2+1.0), 4.82), 'snow_roof', .06)
    for a in range(5): b.cyl((L/2, 0, -3), (L/2, 0, H-1.2), W/2-1.2, 'plaster_white', 24, None, False) if a == 0 else None       # apse
    b.cyl((L/2, 0, H-1.2), (L/2, 0, H+2.4), W/2-.8, 'snow_roof', 24, .05)
    for an in (-50, 0, 50): arch(b, T(L/2, 0, 2.6) @ R(90+an) @ T(0, -(W/2-1.2)-.02, 0), 1.0, 3.4)
    Q.roof(b, L, W, zr, p, .55, .45, r, .5, .16, [], 'church roof', 'timber_dark')
    t, TH = 5.4, 21.5; X = -L/2-t/2+.6; b.box((X-t/2, -t/2, -4), (X+t/2, t/2, TH), 'plaster_white', .05)
    for u in (-1, 1):
        for v in (-1, 1):
            for k in range(int(TH/.62)): e = .55 if k % 2 else .85; f = .85 if k % 2 else .55; b.box((X+u*(t/2+.05), v*(t/2+.05), k*.62+.01), (X+u*(t/2+.05-e), v*(t/2+.05-f), k*.62+.60), 'limestone', .02)      # corner stones
    for q in (7.2, 14.2, TH-.25): b.box((X-t/2-.18, -t/2-.18, q), (X+t/2+.18, t/2+.18, q+.3), 'limestone', .05); b.box((X-t/2-.17, -t/2-.17, q+.3), (X+t/2+.17, t/2+.17, q+.36), 'snow_roof')
    for an in (0, 90, 180, 270):
        m = T(X, 0, 0) @ R(an) @ T(0, -t/2, 0)
        for s in (-1, 1): arch(b, m @ T(s*1.05, 0, 16.6), 1.15, 3.1, mat='interior_dark'); [b.box((s*1.05-.55, -.10, 16.75+k*.3), (s*1.05+.55, -.04, 16.82+k*.3), 'timber_dark', 0, m) for k in range(8)]
        arch(b, m @ T(0, 0, 8.6), .7, 1.9)
        b.cyl((m @ [0, -.02, 12.6, 1])[:3], (m @ [0, -.12, 12.6, 1])[:3], 1.22, 'iron', 36); b.cyl((m @ [0, -.12, 12.6, 1])[:3], (m @ [0, -.15, 12.6, 1])[:3], 1.08, 'clock', 36)
        for h in range(12): a = h*math.pi/6; b.beam((m @ [.82*math.sin(a), -.165, 12.6+.82*math.cos(a), 1])[:3], (m @ [1.0*math.sin(a), -.165, 12.6+1.0*math.cos(a), 1])[:3], .07, .02, 'iron', m[:3, 1])
        for a, l, w in ((math.radians(142), .62, .11), (math.radians(270), .92, .07)): b.beam((m @ [0, -.18, 12.6, 1])[:3], (m @ [l*math.sin(a), -.18, 12.6+l*math.cos(a), 1])[:3], w, .02, 'iron', m[:3, 1])
    Hs, n = 17.5, 8; rz = lambda q: (t/2*1.12)*(1-q)**1.0 + .30*np.exp(-q*9) + .05                     # spire with a kick at the foot, shingle courses
    for k in range(58):
        q0, q1 = k/58, (k+1)/58+.004; a = (np.arange(n)+.5)*2*np.pi/n; s0, s1 = rz(q0)/math.cos(math.pi/n)+.02, rz(q1)/math.cos(math.pi/n); f0 = np.clip(1-q0*7, 0, 1)
        sq = lambda a, R0, f: R0*(1 + f*(1/np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a)))*.924-1)); A0 = np.stack([X+sq(a, s0, f0)*np.cos(a), sq(a, s0, f0)*np.sin(a), np.full(n, TH+.35+q0*Hs)], 1); A1 = np.stack([X+sq(a, s1, f0)*np.cos(a), sq(a, s1, f0)*np.sin(a), np.full(n, TH+.35+q1*Hs)], 1)
        for i in range(n): j = (i+1) % n; b.add([A0[i], A0[j], A1[j], A1[i]], [0, 1, 2, 3], 'spire')
    b.box((X-t/2-.3, -t/2-.3, TH), (X+t/2+.3, t/2+.3, TH+.42), 'spire', .04)
    def sn(u, v):                                                                                  # snow lies on the real facets: cut the ray at angle a with the octagon edge it meets
        a = u*2*np.pi; st = 2*np.pi/n; i = np.floor(a/st-.5); f0 = np.clip(1-v*7, 0, 1); R0 = (rz(v)+.03)/math.cos(math.pi/n)
        vert = lambda an: (lambda r_: (r_*np.cos(an), r_*np.sin(an)))(R0*(1 + f0*(1/np.maximum(np.abs(np.cos(an)), np.abs(np.sin(an)))*.924-1)))
        (ax, ay), (bx, by) = vert((i+.5)*st), vert((i+1.5)*st); dx, dy = np.cos(a), np.sin(a); rad = np.abs(ax*by-ay*bx)/np.maximum(np.abs(dx*(by-ay)-dy*(bx-ax)), 1e-6)
        m = V.ss(.05, .42, V.fb(a*2.2, v*Hs, 3.2, 'spire', 4) + .50*np.cos(a-2.2) - .22 + .35*(1-v)**4 - .25*v); rad = rad + .13*m - .14*(1-m); return np.c_[X+rad*np.cos(a), rad*np.sin(a), TH+.37+v*(Hs-.5)]
    b.grid((0, 0, 0), (1e-9, 0, 0), (0, 1e-9, 0), 120, 150, 'snow_roof', sn)
    top = TH+.35+Hs; b.cyl((X, 0, top-.5), (X, 0, top+2.3), .05, 'iron', 8); b.box((X-.5, -.04, top+1.5), (X+.5, .04, top+1.6), 'iron')
    for k in range(6): a0, a1 = k*np.pi/6-np.pi/2, (k+1)*np.pi/6-np.pi/2; b.cyl((X, 0, top+.5+.32*math.sin(a0)), (X, 0, top+.5+.32*math.sin(a1)), max(.32*math.cos(a0), .001), 'gold', 14, max(.32*math.cos(a1), .001), False)
    b.box((X-.9, -t/2-.12, -.3), (X+.9, -t/2+.02, 3.0), 'timber_dark', .02); b.obj('church', c, W0)
    w = MB('churchyard'); P = [(W0 @ [a, q, 0, 1])[:2] for a, q in ((-16, -9), (15, -9), (17, 0), (15, 9.5), (-16, 9.5))]                          # low wall round the churchyard
    for p0, p1 in zip(P[:-1], P[1:]):
        d = np.hypot(*(p1-p0)); k = int(d/.8)
        for i in range(k):
            a, e = p0+(p1-p0)*i/k, p0+(p1-p0)*(i+1)/k; m_ = (a+e)/2
            if V.lane_dist(*m_)[0] < .4: continue
            zz = V.H(*m_)+.12; an = math.degrees(math.atan2(*(e-a)[::-1])); w.cbox((*m_, zz+.35), (d/k-.02, .5, 1.1+r.uniform(-.04, .04)), 'limestone', .05, an); w.cbox((*m_, zz+1.0), (d/k+.03, .62, .30+r.uniform(-.05, .06)), 'snow_roof', .10, an)
    for i in range(60):                                                                             # graves
        a, q = r.uniform(-8, 13), r.choice([-1, 1])*r.uniform(6.6, 8.4); g = (W0 @ [a, q, 0, 1])[:2]; zz = V.H(*g)
        if V.lane_dist(*g)[0] < 1: continue
        w.cbox((*g, zz+.45), (.55, .14, 1.0), 'limestone', .03, yaw+90+r.normal(0, 5)); w.cbox((*g, zz+.98), (.6, .2, .12), 'snow_roof', .03, yaw+90)
    w.obj('churchyard', c)
