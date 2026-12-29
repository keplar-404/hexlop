"""R1 ROOF DRESSING: everything that stands, hangs or lies on the roofs of R1, P1, P2, the annexes, the BOX tray and the street terraces.

build(pigeons=True, seed=7)   creates everything in collection('r1_roof'). Shell = assets/r1.py, props = assets/kit_roof.py.
All numbers are LOCAL to the block (same frame as r1.py: world = X @ local, the block is turned 1 deg).
Hero positions were triangulated from graded_start / ungraded / graded_end with the solved camera, see HERO."""
from lib.core import *
from assets import kit_roof as K
from assets.r1 import X, ROOFS, ZR, Z1, Z2, XB

ZP1, ZP2, ZB, ZA, ZC, ZT = 112.05, 112.1, 100.0, 98.6, 97.75, 103.2   # floors: P1, P2, P1 base, annex A, annex B, BOX tray
HERO = dict(tank1=(36.25, -118.71), tank2=(41.61, -118.30), tank_p2=(50.53, -111.26), tank_s=(44.70, -142.95),
            plant=(34.88, 38.7, -114.7, -107.75), tower=(52.6, -121.3), split1=(25.05, -99.75), split2=(29.15, -99.75))
MEMBRANE = ('roof_silver', 'roof_silver', 'roof_membrane_grey', 'roof_silver', 'stucco_cream', 'roof_silver', 'roof_tar', 'roof_silver')
CEDAR = dict(body_mat='r1r_cedar', roof_mat='r1r_cedar_roof')


def M(x, y, z=0., rot=0.): return X @ T(x, y, z) @ R(rot)
def W(pts): return [tuple((X @ np.array([*p, 1.]))[:3]) for p in pts]


class Dress:
    """Collection + a bag of baked meshes in local space."""
    def __init__(self, coll): self.c, self.b = coll, {}
    def mb(self, name): return self.b.setdefault(name, MB('r1r_'+name))
    def put(self, kind, x, y, z, rot=0., seed=0, **k): return K.put(kind, self.c, M(x, y, z, rot), seed, **k)
    def flush(self):
        for n, b in self.b.items(): b.obj('r1r_'+n, self.c, X)


# ---------------------------------------------------------------- roofing: patches, seams, drains, flashings
def patch(b, x, y, w, d, z, mat, rot=0., t=.008, wob=.035):
    """Torch-on repair sheet: rectangle with ragged edges and real thickness."""
    r = b.r; P = []
    for (ax, ay), (bx, by) in zip([(-1, -1), (1, -1), (1, 1), (-1, 1)], [(1, -1), (1, 1), (-1, 1), (-1, -1)]):
        n = max(2, int(math.hypot((bx-ax)*w/2, (by-ay)*d/2)/.35))
        for s in np.arange(n)/n: P.append(((ax+(bx-ax)*s)*w/2+r.normal(0, wob*.5), (ay+(by-ay)*s)*d/2+r.normal(0, wob*.5)))
    m = T(x, y) @ R(rot); P = np.c_[np.array(P), np.zeros(len(P)), np.ones(len(P))] @ m.T
    b.prism(P[:, :2], z-.02, z+t, mat)


def seam(b, p0, p1, z, w=.11, mat='r1r_seam', t=.006, step=.28):
    """Hand-mopped tar line with a wandering edge; some stretches are missing."""
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1-p0); d = (p1-p0)/L; n_ = np.array([-d[1], d[0]]); k = max(2, int(L/step)); r = b.r
    s = np.linspace(0, L, k+1); wl, wr = w/2*(1+r.normal(0, .28, k+1)), w/2*(1+r.normal(0, .28, k+1)); c = np.cumsum(r.normal(0, .008, k+1)); c -= np.linspace(0, c[-1], k+1)
    A = p0+d*s[:, None]+n_*(c+wl)[:, None]; B = p0+d*s[:, None]+n_*(c-wr)[:, None]; keep = np.repeat(r.random(k//6+2) > .07, 6)[:k]
    V = np.vstack([np.c_[A, np.full(k+1, z+t)], np.c_[B, np.full(k+1, z+t)]]); i = np.arange(k)[keep]; b.add(V, np.stack([i+k+1, i+k+2, i+1, i], 1), mat)


def splat(b, x, y, z, s, mat='r1r_seam', t=.007):
    """Round-ish mastic dab with fingers."""
    n = 18; a = np.arange(n)*2*np.pi/n; q = s*(.72+.5*b.r.random(n)); b.prism(np.c_[x+np.cos(a)*q, y+np.sin(a)*q*.8], z-.01, z+t, mat)


def wash(b, x, y, z, s, mat, t=.006, sy=1., box=None):
    """Worn coating: large island with a fractal shoreline plus loose flakes round it. box=(x0,x1,y0,y1) clips it."""
    r = b.r; n = 72; a = np.arange(n)*2*np.pi/n; q = np.full(n, .78)
    for k, g in ((2, .17), (3, .13), (5, .10), (9, .07), (15, .05), (27, .04)): q += g*r.normal()*np.sin(k*a+r.random()*6.28)
    P = np.c_[x+np.cos(a)*q*s, y+np.sin(a)*q*s*sy]; g = r.random(); clip = (lambda p: np.c_[np.clip(p[:, 0], *box[:2]), np.clip(p[:, 1], *box[2:])]) if box else (lambda p: p)
    b.prism(clip(P), z-.01, z+t, mat, rnd=g)
    for i in range(int(16*s)):
        a0, d = r.random()*6.28, s*(.8+.45*r.random()); c = np.array([x+math.cos(a0)*d, y+math.sin(a0)*d*sy]); e = .03+.13*r.random()**2; m = 9; aa = np.arange(m)*2*np.pi/m; f = e*(.55+.7*r.random(m))
        if box is None or (box[0]+.2 < c[0] < box[1]-.2 and box[2]+.2 < c[1] < box[3]-.2): b.prism(np.c_[c[0]+np.cos(aa)*f, c[1]+np.sin(aa)*f], z-.01, z+t-.001, mat, rnd=g)


def drain(b, x, y, z):
    """Roof drain: lead flashing, sump ring, cast dome strainer, leaves' worth of grime around it."""
    splat(b, x, y, z, .62, 'roof_tar', .006); b.cyl((x, y, z), (x, y, z+.012), .34, 'metal_galv_dirty', 24); b.ring((x, y, z), .19, .13, .05, 'metal_rust_dark', 20); b.cyl((x, y, z), (x, y, z+.016), .13, 'interior_dark', 16)
    for i in range(10):
        a = i*np.pi/5; c, s = math.cos(a), math.sin(a); b.tube([(x+c*.145, y+s*.145, z+.03), (x+c*.13, y+s*.13, z+.13), (x+c*.03, y+s*.03, z+.18)], .009, 'metal_rust_dark', 5, .05)
    b.ring((x, y, z+.09), .15, .132, .015, 'metal_rust_dark', 16)


def boot(b, x, y, z, r=.05, h=.7, mat='metal_rust_dark', cap=False):
    """Soil / vent pipe with lead boot and mastic collar."""
    splat(b, x, y, z, r*4.5+.07); b.cyl((x, y, z), (x, y, z+.16), r*2.1, 'metal_galv_dirty', 14, r*1.15); b.cyl((x, y, z), (x, y, z+h), r, mat, 14)
    b.ring((x, y, z+.15), r*1.35, r, .03, 'metal_dark', 14); b.ring((x, y, z+h-.06), r*1.22, r*.8, .08, mat, 14); b.cyl((x, y, z+h-.02), (x, y, z+h-.005), r*.8, 'interior_dark', 12)
    if cap: b.cyl((x, y, z+h+.08), (x, y, z+h+.2), r*2.1, 'metal_galv', 14, .01); [b.beam((x+q*r, y, z+h-.03), (x+q*r, y, z+h+.1), .015, .015, 'metal_galv') for q in (-1, 1)]


def _shard(b, p, s, t, tilt, mat_):
    """Flat broken slab: irregular 5-7 sided outline of half-width s, thickness t, lying on its low edge."""
    r = b.r; n = int(r.integers(5, 8)); a = np.sort((np.arange(n)+r.uniform(-.38, .38, n))*2*np.pi/n); q = s*r.uniform(.62, 1.08, n); asp = r.uniform(.55, .95)
    o = np.c_[q*np.cos(a), q*np.sin(a)*asp]; under = o*r.uniform(.86, .98, (n, 1)); i = np.arange(n); j = (i+1) % n                # undercut break: the lower edge is set back unevenly
    V = np.vstack([np.c_[under, np.zeros(n)], np.c_[o, np.full(n, t)]]); M = T(p[0], p[1], p[2]-.006) @ R(r.random()*360) @ R(tilt, 'x')
    V = V @ M[:3, :3].T+M[:3, 3]; V[:, 2] += p[2]-.006-V[:, 2].min(); g = r.random()
    b.add(V, np.stack([i, j, j+n, i+n], 1), mat_, None, g); b.add(V, (i+n)[None], mat_, None, g); b.add(V, i[::-1][None], mat_, None, g)


def rubble(b, x, y, z, n, sx, sy, mats=('stucco_white_dirty', 'concrete_dirty', 'limestone', 'stucco_cream'), big=.17):
    """Drift of broken stucco: flat angular slabs lying on each other, half bricks, a few rounded lumps."""
    r = b.r
    for i in range(n):
        s = big*(.22+.9*r.random()**2.2); p = (x+r.normal(0, sx), y+r.normal(0, sy)); h = s*(.35+.5*r.random())
        k = r.random(); m = mats[r.integers(len(mats))]
        if k < .15: K._blob(b, (*p, z+h*.55), (s, s*(.6+.4*r.random()), h*.7), m, r, 7, .28, -h*.55)
        elif k < .32: b.box((-.055-.045*(i % 3 == 0), -.05, 0), (.055+.045*(i % 3 == 0), .05, .062), 'brick_brown', .006, T(*p, z-.008) @ R(r.random()*180) @ R(r.normal(0, 8), 'x'))
        else: _shard(b, (*p, z), s*1.25, r.uniform(.02, .06) if s > .05 else r.uniform(.012, .025), r.uniform(5, 25), m)


def boards(b, x0, x1, y0, y1, z, w=.145, gap=.012, along='x', mat='kit_board', missing=.05, skew=.5):
    """Timber deck on sleepers; boards run along `along`, butt-jointed, some lifted, rotten or gone."""
    r = b.r; (a0, a1, c0, c1) = (x0, x1, y0, y1) if along == 'x' else (y0, y1, x0, x1); m = np.eye(4) if along == 'x' else np.array([[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]])
    def bx(lo, hi, mt, bev=0, q=None): b.box(*(np.array([(lo[0], lo[1], lo[2]), (hi[0], hi[1], hi[2])]) if along == 'x' else np.array([(lo[1], lo[0], lo[2]), (hi[1], hi[0], hi[2])])), mt, bev, q)
    for s in np.arange(a0+.12, a1, .62): bx((s-.035, c0, z), (s+.035, c1, z+.07), 'wood_plank')
    for c in np.arange(c0, c1-w*.6, w+gap):
        s = a0-r.random()*1.6
        while s < a1:
            L = r.choice([2.44, 3.05, 3.66]); u0, u1 = max(s, a0)+.003+r.random()*.02, min(s+L, a1)-.003-r.random()*.02; s += L
            if u1-u0 < .2 or r.random() < missing: continue
            q = T((u0+u1)/2, c+w/2) @ R(r.normal(0, skew*.25)) @ T(-(u0+u1)/2, -c-w/2) if along == 'x' else None; h = z+.07+r.random()*.006
            bx((u0, c, h), (u1, c+w, h+.028), mat, .004, q)


# ---------------------------------------------------------------- hero units
def plant_box(b):
    """Big white sheet-steel plant room on P1 with the fat segmented pipe over its NW corner, pyramid cowl, south louvre."""
    x0, x1, y0, y1 = HERO['plant']; z0, zt = ZP1+.16, 115.97; zf = zt-.20; W_, G = 'metal_white', 'metal_galv'; r = b.r; t = .09
    for y in np.linspace(y0+.15, y1-.15, 6): b.ibeam((x0-.12, y, ZP1+.09), (x1+.12, y, ZP1+.09), .13, .16, 'metal_rust_dark', .014)
    c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for s, (a, d) in enumerate(zip(c, c[1:]+c[:1])):
        a, d = np.array(a), np.array(d); L = np.linalg.norm(d-a); u = (d-a)/L; m = T(*a) @ R(math.degrees(math.atan2(u[1], u[0]))); n = int(round(L/1.17))
        for i in range(n):
            s0, s1 = L*i/n, L*(i+1)/n; zz = [z0, z0+1.28, z0+2.55, zt-.03]
            for k in range(3):
                if s == 0 and .25 < (s0+s1)/2/L < .97 and k < 2: continue                         # louvre opening
                b.box((s0+.004, r.random()*.005, zz[k]+.004), (s1-.004, t, zz[k+1]-.004), W_, .006, m)
            if i: b.box((s0-.03, -.016, z0+.02), (s0+.03, .004, zt-.08), W_, .004, m); K.bolts(b, [(m @ [s0+e, -.016, z, 1])[:3] for z in np.arange(z0+.12, zt-.1, .24) for e in (-.0,)], (m @ [0, -1, 0, 0])[:3], .012, 'metal_rust')
        for z in (z0+1.28, z0+2.55): b.box((0, -.012, z-.02), (L, .004, z+.02), W_, .003, m)
        b.box((-.02, -.03, z0-.02), (L+.02, .02, z0+.10), 'metal_rust', .006, m); b.box((-.045, -.045, zt-.10), (L+.045, .17, zt), W_, .012, m); b.box((-.03, -.03, zt-.13), (L+.03, 0, zt-.10), 'metal_rust', 0, m)
    # south louvre
    lx0, lx1, lz0, lz1 = x0+.95, x1-.08, z0+.14, z0+2.5
    b.box((lx0, y0+.16, lz0), (lx1, y0+.2, lz1), 'interior_dark'); n = int((lz1-lz0)/.085)
    for i in range(n): z = lz0+(i+.5)*(lz1-lz0)/n; b.box((lx0, -.055, -.004), (lx1, .055, .004), 'metal_louvre_dark' if i % 9 else 'metal_galv_dirty', 0, T(0, y0+.07, z) @ R(-38, 'x'), (.4+.2*r.random()))
    for x in np.linspace(lx0, lx1, 4): b.box((x-.035, y0-.02, lz0-.04), (x+.035, y0+.12, lz1+.04), 'metal_galv_dirty', .006)
    for z in (lz0-.04, lz1): b.box((lx0-.04, y0-.025, z), (lx1+.04, y0+.12, z+.05), 'metal_galv_dirty', .006)
    b.box((lx0-.1, y0-.2, lz1+.06), (lx1+.1, y0, lz1+.085), 'metal_galv', .004, T(0, 0, 0))
    # top: membrane tray, felt laps, patches, pyramid cowl
    b.box((x0+.1, y0+.1, zf-.1), (x1-.1, y1-.1, zf), 'stucco_white_dirty', skip='z')
    for y in np.arange(y0+1.0, y1-.3, 1.02): seam(b, (x0+.18, y), (x1-.18, y), zf, .05, 'roof_membrane_grey', .005, .3)
    patch(b, x0+1.35, y1-2.25, 1.0, .75, zf, 'stucco_cream', 18, .012, .16); patch(b, x0+1.5, y0+2.9, 1.5, 1.05, zf, 'stucco_cream', -8, .010, .12); patch(b, x0+.7, y0+.75, .9, 1.0, zf, 'roof_membrane_grey', 4, .008)
    px, py, pw, ph = x1-1.22, y0+1.95, 1.0, 1.0; b.box((px-pw-.06, py-pw-.06, zf), (px+pw+.06, py+pw+.06, zf+.2), G, .015); z = zf+.2
    for a in range(4):                                                             # four standing-seam facets, hipped cap
        m = T(px, py, z) @ R(a*90); b.add((np.array([(-pw, -pw, 0), (pw, -pw, 0), (.1, -.1, ph), (-.1, -.1, ph)]) @ m[:3, :3].T)+m[:3, 3], [0, 1, 2, 3], 'metal_galv_dirty'); b.beam((m @ [-pw, -pw, .01, 1])[:3], (m @ [-.1, -.1, ph+.01, 1])[:3], .05, .03, G)
        for q in (-.33, .33): b.beam((m @ [q*pw, -pw, .015, 1])[:3], (m @ [q*.1, -.1-(0), ph+.012, 1])[:3], .025, .03, 'metal_galv_dirty')
    b.box((px-.15, py-.15, z+ph-.03), (px+.15, py+.15, z+ph+.1), G, .02); b.cyl((px, py, z+ph+.1), (px, py, z+ph+.32), .07, 'metal_rust', 12); b.cyl((px, py, z+ph+.3), (px, py, z+ph+.4), .16, G, 14, .02)
    # fat segmented pipe: rises outside the north wall, rolls over the NW corner and dives into the tray
    cx = x0+.55; R_ = .40; P = np.array([(cx-.12, y1+.62, ZP1+1.6), (cx-.12, y1+.62, zt+.15), (cx-.08, y1+.28, zt+.62), (cx, y1-.35, zt+.78), (cx+.06, y1-.95, zt+.55), (cx+.1, y1-1.3, zt-.1), (cx+.1, y1-1.32, zf)])
    b.tube(P, R_, W_, 26, .5)
    Q = _arc(P, .42)
    for p, d in Q: K._torus(b, (0, 0, 0), R_+.012, .03, 'metal_galv_dirty', 26, 6, K._facing(p, d))
    b.ring((cx+.1, y1-1.32, zf), R_+.16, R_, .06, 'metal_galv_dirty', 26); splat(b, cx+.1, y1-1.32, zf, .75)
    for z in (ZP1+2.2, ZP1+3.3): b.beam((cx-.5, y1+.0, z), (cx-.5, y1+.7, z), .05, .05, 'metal_rust'); b.beam((cx+.28, y1+.0, z), (cx+.28, y1+.7, z), .05, .05, 'metal_rust')
    # small roof fittings, conduit along the west edge, gauge holes and service hatch on the west wall
    for y, s in ((y0+3.35, .5), (y0+2.35, .55)): b.box((x0+.75, y-.09, zf), (x0+.75+s, y+.09, zf+.13), 'metal_dark', .01); b.box((x0+.72, y-.13, zf), (x0+.78+s, y-.09, zf+.02), 'r1r_seam')
    b.tube([(x0+.33, y0+.25, zf+.08), (x0+.33, y1-1.9, zf+.08), (x0+.42, y1-2.3, zf+.08), (x0+.42, y1-2.3, zf-.05)], .03, 'metal_galv', 8); b.tube([(x0+.24, y0+.25, zf+.06), (x0+.24, y1-.4, zf+.06)], .018, 'rubber_black', 6)
    for y in np.arange(y0+.6, y1-2.2, 1.1): b.cbox((x0+.28, y, zf+.02), (.3, .09, .04), 'rubber_black', .008)
    for y, z in ((y1-1.1, zt-.9), (y0+2.3, zt-1.15), (y0+4.4, zt-2.2)): b.cyl((x0-.02, y, z), (x0+.01, y, z), .085, 'metal_dark', 14); b.cyl((x0-.024, y, z), (x0-.018, y, z), .055, 'interior_dark', 12); b.box((x0-.014, y-.02, z-.75), (x0-.001, y+.02, z-.1), 'metal_rust')
    b.box((x0-.035, y0+.7, z0+.35), (x0+.01, y0+1.5, z0+2.1), W_, .012); [b.box((x0-.06, y0+.66, z), (x0-.02, y0+.78, z+.12), 'metal_dark', .006) for z in (z0+.6, z0+1.7)]; b.box((x0-.07, y0+1.36, z0+1.15), (x0-.03, y0+1.42, z0+1.32), 'metal_alu', .006)
    b.box((x0-.2, y0+5.0, z0+.5), (x0, y0+5.55, z0+1.35), 'metal_grey', .015); b.tube([(x0-.1, y0+5.27, z0+1.35), (x0-.1, y0+5.27, zt+.1), (x0+.33, y0+5.27, zt+.1), (x0+.33, y0+5.27, zf+.08)], .025, G, 8, .12); b.tube([(x0-.1, y0+5.2, z0+.5), (x0-.1, y0+5.2, ZP1+.08), (x0-.1, y0+2.0, ZP1+.08)], .025, G, 8, .1)


def _arc(P, step):
    """Points + tangents every `step` along a rounded polyline."""
    from lib.core import _round
    Q = _round(np.asarray(P, float), .5); d = np.diff(Q, axis=0); L = np.linalg.norm(d, axis=1); s = np.r_[0, np.cumsum(L)]; out = []
    for t in np.arange(step*.5, s[-1]-.1, step): i = min(np.searchsorted(s, t)-1, len(d)-1); out.append((Q[i]+d[i]*(t-s[i])/L[i], d[i]/L[i]))
    return out


def vent_cluster(D):
    """2x2 vents on a galvanised box east of the plant room: two exhaust fans in front, two big turbine balls behind; steams in the shot."""
    b = D.mb('vents'); x0, x1, y0, y1 = 41.75, 44.45, -112.1, -108.75; zt = ZP1+1.55; G = 'metal_galv_dirty'
    for y in (y0+.2, (y0+y1)/2, y1-.2): b.ibeam((x0-.1, y, ZP1+.1), (x1+.05, y, ZP1+.1), .12, .18, 'metal_rust_dark', .012)
    for i, (ya, yb) in enumerate(((y0, (y0+y1)/2-.006), ((y0+y1)/2+.006, y1))): b.box((x0, ya, ZP1+.2), (x1, yb, zt), G, .015); b.box((x0-.02, ya+.1, ZP1+.35), (x0+.01, yb-.1, zt-.15), 'metal_galv', .008)
    b.box((x0-.05, y0-.05, zt-.06), (x1+.05, y1+.05, zt), 'metal_galv', .01); b.box((x0-.06, y0-.03, ZP1+.35), (x0+.2, y0+.005, zt-.12), 'metal_dark', .004)
    for i in range(11): b.box((x0+.3, y0-.03, ZP1+.36+i*.1), (x1-.1, y0+.0, ZP1+.40+i*.1), 'metal_louvre_dark', 0, None, .5)
    b.box((x0+1.28, y0, zt), (x0+1.31, y1, zt+.05), 'metal_dark'); boards(b, x0+.1, x1, y0-1.35, y0-.2, ZP1+.02, .14, .02, 'x', 'kit_board', .08)
    for x, s in ((42.4, 0), (43.75, 1)): D.put('fan', x, -111.35, zt, 20*s, s, r=.46, blades=7, sh=.3, guard=bool(s))
    for x, y in ((42.45, -109.75), (43.8, -109.75), (43.1, -109.1)): D.put('turbine', x, y, zt, x*40, int(y*9) % 2, r=.36, h=.95)
    b.box((39.35, -113.0, ZP1+.1), (40.75, -110.4, ZP1+1.95), 'stucco_cream', .03); b.box((39.28, -113.07, ZP1+1.95), (40.82, -110.33, ZP1+2.03), 'stucco_cream', .01); b.box((39.3, -113.05, ZP1), (40.8, -110.35, ZP1+.16), 'roof_tar')   # cream intake plenum
    b.box((39.5, -113.03, ZP1+.5), (40.6, -112.98, ZP1+1.6), 'metal_louvre_dark'); [b.box((39.5, -113.07, ZP1+.52+i*.12), (40.6, -113.02, ZP1+.58+i*.12), 'metal_galv_dirty') for i in range(9)]
    K.duct_run(D.c, W([(40.0, -111.2, ZP1+1.5), (41.8, -111.2, ZP1+1.5)]), .55, .5, 41); K.duct_run(D.c, W([(38.7, -111.6, ZP1+1.2), (39.4, -111.6, ZP1+1.2)]), .6, .6, 42)


def ribbed_tower(D):
    """P2 cooling unit: rounded-shoulder sheet-steel casing with pressed ribs, pipe hoops at the section joints, mid-height rail, 3-bay south intake, big slow fan."""
    cx, cy = HERO['tower']; b = MB('r1r_tower'); w, d, zb, H = 3.3, 7.1, .95, 4.15; h = w/2; C = 'metal_white'; G = 'metal_galv'; r = b.r
    R1, R2 = .95, .22
    def prof(e=0., z0=0., R1=R1):                                                 # west-bottom -> over the top -> east-bottom (walk), offset e outwards
        a = np.linspace(np.pi, np.pi/2, 9); c_ = np.linspace(np.pi/2, 0, 5)
        return np.array([(-h-e, z0)] + [(-h+R1+(R1+e)*math.cos(q), H-R1+(R1+e)*math.sin(q)) for q in a] + [(h-R2+(R2+e)*math.cos(q), H-R2+(R2+e)*math.sin(q)) for q in c_] + [(h+e, z0)]) + [0, zb]
    def shell(ya, yb, e, mat, ends=True, e0=0., z0=0.):
        P = prof(e, z0); n = len(P); V = np.vstack([np.c_[P[:, 0], np.full(n, ya), P[:, 1]], np.c_[P[:, 0], np.full(n, yb), P[:, 1]]]); i = np.arange(n-1); g = r.random(); b.add(V, np.stack([i, i+n, i+n+1, i+1], 1), mat, None, g, False)
        if ends:
            Q = prof(e0-.02, z0); U = np.vstack([np.c_[P[:, 0], np.full(n, ya), P[:, 1]], np.c_[Q[:, 0], np.full(n, ya), Q[:, 1]]]); b.add(U, np.stack([i, i+1, i+n+1, i+n], 1), mat, None, g)
            U = U.copy(); U[:, 1] = yb; b.add(U, np.stack([i, i+n, i+n+1, i+1], 1), mat, None, g)
    ys = np.linspace(-d/2, d/2, 8)
    for k, (a, c_) in enumerate(zip(ys[:-1], ys[1:])):
        shell(a+.012, c_-.012, 0, C)
        for q in (.2, .4, .6, .8): y = a+(c_-a)*q; b.box((-h-.028, y-.05, zb+.18), (-h+.01, y+.05, zb+H-R1-.02), C, .012); b.box((h-.01, y-.05, zb+.18), (h+.028, y+.05, zb+H-R2-.1), C, .012)      # pressed ribs
        for q in (.3, .7):                                                        # ribs carry on over the shoulder
            y = a+(c_-a)*q; P = prof(.022); [b.beam((P[j, 0], y, P[j, 1]), (P[j+1, 0], y, P[j+1, 1]), .06, .02, C, up=(0, 1, 0)) for j in range(1, 10)]
        if k: shell(a-.035, a+.035, .03, C); y = a; P = prof(.085, .3); (k in (2, 5)) and b.tube([(p[0], y, p[1]) for p in P], .038, G, 10, .03)   # joint bands, two pipe hoops
    b.box((-h-.05, -d/2-.03, zb-.06), (h+.05, d/2+.03, zb+.1), G, .015)
    P = prof(-.03); b.add(np.c_[P[:, 0], np.full(len(P), d/2-.03), P[:, 1]], np.arange(len(P))[None], C)                  # north end
    for x in (-.8, .0, .8): b.box((x-.36, d/2-.05, zb+.5), (x+.36, d/2+.02, zb+2.7), 'metal_galv_dirty', .012)
    # south intake: header plate, 3 bays x 2 rows of blades in front of a dark plenum
    yf = -d/2; b.add(np.c_[P[:, 0], np.full(len(P), yf+.42), P[:, 1]][::-1], np.arange(len(P))[None], 'interior_dark')
    P2 = prof(-.0); top = zb+H-.42
    b.add([(-h, yf, top), (h, yf, top), (h, yf, zb+H-R2), (h-.07, yf, zb+H-.07), (h-R2, yf, zb+H)] + [(p[0], yf, p[1]) for p in P2[9:0:-1] if p[1] > top], np.arange(5+sum(p[1] > top for p in P2[9:0:-1]))[None], C)
    for x in (-h+.05, -h/3, h/3, h-.05): b.box((x-.05, yf-.04, zb+.1), (x+.05, yf+.16, top+.02 if abs(x) < h-.1 or x > 0 else zb+H-R1+.25), C, .012)
    for z in (zb+.12, zb+1.85, top-.04): b.box((-h+.02, yf-.03, z-.045), (h-.02, yf+.12, z+.045), C, .01)
    for i in range(38):
        z = zb+.24+i*(top-zb-.32)/38
        for a, c_ in ((-h+.1, -h/3-.05), (-h/3+.05, h/3-.05), (h/3+.05, h-.1)):
            if r.random() > .02: b.box((a, -.05, -.004), (c_, .05, .004), 'metal_louvre_dark', 0, T(0, yf+.08, z) @ R(-40+r.normal(0, 2), 'x'), .3+.3*r.random())
    # fan deck ring, rail loops, hatch, conduit on top
    fx, fy, fr = .22, .62, 1.40; zt = zb+H
    b.cyl((fx, fy, zt-.35), (fx, fy, zt+.10), fr+.22, C, 48, fr+.17); b.ring((fx, fy, zt+.08), fr+.24, fr+.05, .05, G, 48)
    for a in range(0, 360, 30): q = math.radians(a); b.box((fr+.17, -.02, -.3), (fr+.23, .02, .1), C, 0, T(fx, fy, zt) @ R(a))
    b.box((-.35, -d/2+.35, zt), (.55, -d/2+1.15, zt+.07), C, .02); [b.cyl((x, -d/2+.55, zt+.07), (x, -d/2+.55, zt+.13), .02, 'metal_dark', 8) for x in (-.2, .4)]
    b.tube([(-.9, -d/2+.3, zt), (-.9, -d/2+.3, zt+.42), (-.1, -d/2+.3, zt+.42), (-.1, -d/2+.3, zt)], .024, G, 8, .14); b.tube([(-.75, -d/2+1.25, zt), (-.75, -d/2+1.25, zt+.4), (.9, -d/2+1.25, zt+.4), (.9, -d/2+1.25, zt)], .028, G, 8, .16)
    b.tube([(h-.35, -d/2+.2, zt+.05), (h-.35, -.95, zt+.05), (h-.2, -.8, zt+.05), (h+.07, -.8, zt-.1), (h+.07, -.8, zb)], .03, G, 8); b.box((h-.55, -d/2+1.6, zt), (h-.1, -d/2+2.0, zt+.3), 'metal_grey', .015)
    for y in (2.35, 2.9): b.box((-.9, y-.16, zt), (1.2, y+.16, zt+.12), 'metal_galv_dirty', .015); [b.box((-.85+i*.17, y-.17, zt+.02), (-.79+i*.17, y+.17, zt+.135), 'metal_dark') for i in range(12)]
    b.tube([(-1.0, d/2-.2, zt), (-1.0, d/2-.2, zt+.85), (1.3, d/2-.2, zt+.85), (1.3, d/2-.2, zt)], .028, G, 8, .14); b.tube([(-1.0, d/2-.2, zt+.45), (1.3, d/2-.2, zt+.45)], .02, G, 8)
    # mid-height service pipe along the street side on stand-offs, drops at both ends
    px, pz = -h-.38, zb+2.35
    b.tube([(px, d/2+.35, zb-.4), (px, d/2+.35, pz), (px, -d/2+.15, pz), (px, -d/2+.15, pz-.55), (px+.4, -d/2+.15, pz-.55)], .068, C, 14, .2)
    b.tube([(px-.02, d/2-.3, pz-1.75), (px-.02, -d/2+.1, pz-1.75)], .05, G, 12)
    for y in ys[1:-1]: b.beam((px, y, pz), (-h, y, pz), .05, .05, 'metal_rust'); b.cbox((px, y, pz), (.17, .09, .17), G, .015); b.beam((px, y, pz-1.75), (-h, y, pz-1.75), .05, .04, 'metal_rust')
    for y in (ys[2], ys[5]): K._valve(b, (px, y+.4, pz), (0, 1, 0), .068, 'metal_dark', 'paint_red')
    # dunnage: two long beams on posts, cross beams, grating walk round the west side
    for x in (-h+.35, 0, h-.35): b.ibeam((x, -d/2-.25, zb-.18), (x, d/2+.25, zb-.18), .18, .26, 'metal_rust_dark', .016)
    for y in np.linspace(-d/2+.3, d/2-.3, 4):
        b.ibeam((-h-.75, y, zb-.4), (h+.1, y, zb-.4), .14, .18, 'metal_rust_dark', .014)
        for x in (-h-.6, -h+.35, h-.35): b.beam((x, y, 0), (x, y, zb-.48), .12, .12, 'metal_rust_dark'); b.cbox((x, y, .03), (.36, .36, .06), 'concrete_dirty', .01); b.cbox((x, y, .07), (.24, .24, .02), 'metal_rust')
    for x in np.arange(-h-.72, -h-.02, .085): b.box((x-.022, -d/2, zb-.31), (x+.022, d/2, zb-.285), 'metal_rust_dark', 0, None, .4)
    m = X @ T(cx, cy, ZP2) @ R(-1.5); b.obj('r1r_tower', D.c, m)
    K.put('fan', D.c, m @ T(fx, fy, zt+.06), 3, r=fr, blades=10, sh=.62, shroud_mat='metal_galv', blade_mat='metal_white')
    D.put('ac_pad', cx-2.6, cy+2.9, ZP2, 10); bb = D.mb('p2')                      # little braced valve platform at the NW corner
    for x in (-.45, .45): bb.beam((cx-2.75+x, cy+2.6, ZP2), (cx-2.75+x, cy+3.3, ZP2+1.5), .05, .05, G); bb.beam((cx-2.75+x, cy+3.3, ZP2), (cx-2.75+x, cy+2.6, ZP2+1.5), .05, .05, G)
    bb.box((cx-3.3, cy+2.5, ZP2+1.5), (cx-2.2, cy+3.4, ZP2+1.55), 'metal_galv_dirty', .01); bb.beam((cx-3.25, cy+2.6, ZP2+.8), (cx-2.25, cy+2.6, ZP2+.8), .05, .05, G)


def curb_hood(D, x, y, z, w=1.25, h=1.35, face=180, mat='metal_galv_dirty'):
    """Square duct that rises from a curb and rolls over to an open, dark mouth."""
    b = MB(f'r1r_hood{x:.1f}'); R_ = w*.62; a = np.linspace(0, np.pi/2, 9); n = len(a); zc = h-R_
    b.box((-w/2-.1, -w/2-.1, 0), (w/2+.1, w/2+.1, .22), 'metal_rust', .01); b.box((-w/2-.18, -w/2-.18, 0), (w/2+.18, w/2+.18, .03), 'roof_tar'); b.box((-w/2, -w/2, .2), (w/2, w/2, zc), mat, .01)
    S_ = [[(-w/2, w/2-w*0, zc), (w/2, w/2, zc), (w/2, -w/2, zc), (-w/2, -w/2, zc)]]
    out = np.stack([np.stack([np.full(n, sx*w/2), -w/2+(w)*np.cos(a), zc+w*np.sin(a)*.86], 1) for sx in (-1, 1)]); inn = np.array([-w/2, zc]); g = b.r.random()
    for i in range(n-1): b.add([out[0, i], out[1, i], out[1, i+1], out[0, i+1]], [[0, 3, 2, 1][::1]], mat, None, g); [b.add([out[s, i], out[s, i+1], (out[s, 0, 0], *inn)], [[0, 1, 2] if s else [0, 2, 1]], mat, None, g) for s in (0, 1)]
    t = zc+w*.86; b.box((-w/2, -w/2-.55, t-.02), (w/2, -w/2+.02, t), mat, 0, None, g); b.box((-w/2, -w/2-.55, zc), (w/2, -w/2+.02, zc+.02), mat, 0, None, g)
    for sx in (-1, 1): b.box((sx*w/2-.01, -w/2-.55, zc), (sx*w/2+.01, -w/2+.02, t), mat, 0, None, g)
    b.quad((-w/2, -w/2-.12, zc), (w/2, -w/2-.12, zc), (w/2, -w/2-.12, t), (-w/2, -w/2-.12, t), 'interior_dark')
    for q in (-.17, .17): b.box((q*w*1.0-.012, -w/2-.5, zc), (q*w+.012, -w/2-.47, t), 'metal_dark')
    b.box((-w/2, -w/2-.5, (zc+t)/2-.012), (w/2, -w/2-.47, (zc+t)/2+.012), 'metal_dark')
    for lo, hi in (((-w/2-.04, -w/2-.58, t-.02), (w/2+.04, -w/2-.53, t+.04)), ((-w/2-.04, -w/2-.58, zc-.04), (w/2+.04, -w/2-.53, zc+.02)), ((-w/2-.04, -w/2-.58, zc), (-w/2+.02, -w/2-.53, t)), ((w/2-.02, -w/2-.58, zc), (w/2+.04, -w/2-.53, t))): b.box(lo, hi, 'metal_galv', .006)
    for zz in (zc, .5): b.box((-w/2-.025, -w/2-.025, zz-.025), (w/2+.025, w/2+.025, zz+.025), 'metal_galv', .006)
    for sx in (-1, 1): b.beam((sx*(w/2-.1), -w/2-.5, 0), (sx*(w/2-.1), -w/2-.5, zc), .045, .045, 'metal_rust')
    b.obj(b_name(b), D.c, M(x, y, z, face))


def b_name(_): return 'r1r_hood'


# ---------------------------------------------------------------- small props
def pot(b, x, y, z, r=.17, h=.5, n=46, mat='terracotta'):
    """Plant pot with a loose bush of folded leaves."""
    q = b.r; b.cyl((x, y, z), (x, y, z+r*1.5), r*.72, mat, 14, r); b.ring((x, y, z+r*1.4), r*1.1, r*.86, r*.28, mat, 14); b.cyl((x, y, z+r*1.4), (x, y, z+r*1.5), r*.88, 'soil', 12)
    for i in range(7): a = q.random()*6.28; s = r*1.3*q.random(); b.cyl((x, y, z+r*1.4), (x+math.cos(a)*s, y+math.sin(a)*s, z+r*1.5+h*(.5+.5*q.random())), .006, 'kit_leaf', 4)
    for i in range(n):
        a, s = q.random()*6.28, r*(.3+1.5*q.random()); c = np.array([x+math.cos(a)*s, y+math.sin(a)*s, z+r*1.5+h*q.random()]); l = .05+.07*q.random()
        m = T(*c) @ R(math.degrees(a)) @ R(q.normal(20, 28), 'y') @ R(q.normal(0, 30), 'x'); b.add(np.array([(0, 0, 0), (l*.5, -l*.35, .02), (l, 0, 0), (l*.5, l*.35, .02)]) @ m[:3, :3].T + m[:3, 3], [[0, 1, 2], [0, 2, 3]], 'r1r_leaf')


def planter(b, x, y, z, l=1.1, rot=0., n=110):
    m = T(x, y, z) @ R(rot); q = b.r
    for lo, hi in (((-l/2, -.17, .04), (l/2, -.14, .36)), ((-l/2, .14, .04), (l/2, .17, .36)), ((-l/2, -.14, .04), (-l/2+.03, .14, .36)), ((l/2-.03, -.14, .04), (l/2, .14, .36)), ((-l/2, -.14, .04), (l/2, .14, .30))): b.box(lo, hi, 'soil' if hi[2] == .30 else 'kit_board', .004, m)
    for i in range(n):
        c = (m @ [(q.random()-.5)*l, q.normal(0, .11), .34+abs(q.normal(0, .18)), 1])[:3]; s = .05+.08*q.random(); k = T(*c) @ R(q.random()*360) @ R(q.normal(10, 30), 'y'); b.add(np.array([(0, 0, 0), (s*.5, -s*.3, .02), (s, 0, 0), (s*.5, s*.3, .02)]) @ k[:3, :3].T + k[:3, 3], [[0, 1, 2], [0, 2, 3]], 'r1r_leaf')


def chair(b, x, y, z, rot, tipped=False):
    """Folding lawn chair: aluminium tube, webbing straps."""
    m = T(x, y, z) @ R(rot) @ (T(0, .25, .27) @ R(96, 'x') @ T(0, 0, -.1) if tipped else np.eye(4)); P = lambda *p: tuple((m @ [*p, 1])[:3]); A = 'metal_alu'; g = b.r.random()
    for s in (-.26, .26): b.tube([P(s, -.26, 0), P(s, .2, .42), P(s, .36, .95)], .012, A, 6, .05); b.tube([P(s, .28, 0), P(s, -.24, .42)], .012, A, 6); b.tube([P(s, -.24, .42), P(s, .2, .42)], .012, A, 6); b.tube([P(s, -.25, .62), P(s, .27, .62)], .016, 'kit_board', 6)
    for y_, z_ in ((-.24, .42), (.2, .42), (.36, .95), (-.26, .01), (.28, .01)): b.cyl(P(-.26, y_, z_), P(.26, y_, z_), .012, A, 6)
    for i in range(5): u = -.2+i*.095; b.beam(P(-.25, u, .425), P(.25, u, .425), .066, .006, 'r1r_web', up=(0, 0, 1) if not tipped else (0, 1, 0), rnd=g)
    for i in range(6): f = i/6; b.beam(P(-.25, .215+.13*f, .5+.42*f), P(.25, .215+.13*f, .5+.42*f), .062, .006, 'r1r_web', up=(0, 0, 1), rnd=g)


def stepladder(b, x, y, z, rot, h=1.7, flat=False):
    m = T(x, y, z) @ R(rot) @ (R(90, 'x') @ T(0, 0, 0) if flat else np.eye(4)); P = lambda *p: tuple((m @ [*p, 1])[:3]); s = .03 if flat else .34
    for k in (-1, 1): b.beam(P(k*.24, -s, 0), P(k*.16, 0, h), .06, .025, 'paint_yellow'); b.beam(P(k*.24, s, 0), P(k*.16, 0, h), .03, .03, 'metal_alu')
    for i in range(1, int(h/.28)): t = i*.28/h; b.box(*(np.array([(-(.24-.08*t), -s*(1-t)-.05, i*.28), (.24-.08*t, -s*(1-t)+.05, i*.28+.025)])), 'metal_alu', 0, m)
    b.box((-.2, -.1, h-.02), (.2, .1, h+.04), 'paint_yellow', .01, m)


def pigeon(pose, seed):
    """~500 tris, life size (33 cm). pose: stand | peck | puff"""
    b = MB(f'pig{pose}{seed}'); r = b.r; g = r.random(); m = np.eye(4) if pose != 'peck' else T(0, 0, .12) @ R(24, 'y') @ T(0, 0, -.12); f = 1.12 if pose == 'puff' else 1.
    def ell(c, rad, n=10, rnd=g): s = MB('e'); K._blob(s, (0, 0, 0), rad, 'r1r_pigeon', r, n, .0, None, rnd); b.stamp(s, [m @ T(*c[:3]) @ R(c[3], 'y')], False)
    ell((0, 0, .135, -14), (.115, .062*f, .062*f), 12); ell((.085, 0, .205, -62), (.065, .036, .036), 8, (g+.3) % 1); hx = (.115, .24) if pose != 'puff' else (.105, .215); ell((hx[0], 0, hx[1], 0), (.034, .026, .027), 8, (g+.3) % 1)
    b.cyl((m @ [hx[0]+.028, 0, hx[1], 1])[:3], (m @ [hx[0]+.058, 0, hx[1]-.008, 1])[:3], .008, 'metal_dark', 5, 0)
    for s in (-1, 1): b.add(np.array([(.05, s*.058*f, .165), (-.06, s*.066*f, .15), (-.17, s*.02, .115), (-.05, s*.06*f, .11)]) @ m[:3, :3].T + m[:3, 3], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]], 'r1r_pigeon', None, (g+.12) % 1); b.cyl((.012, s*.022, 0), (.0, s*.024, .085), .005, 'metal_rust', 5); b.box((-.012, s*.022-.014, 0), (.032, s*.022+.014, .005), 'metal_rust')
    b.add(np.array([(-.09, -.03, .125), (-.21, -.045, .095), (-.21, .045, .095), (-.09, .03, .125), (-.09, 0, .108), (-.2, 0, .083)]) @ m[:3, :3].T + m[:3, 3], [[0, 3, 2, 1], [0, 1, 5, 4], [4, 5, 2, 3]], 'r1r_pigeon', None, (g+.5) % 1)
    return b.mesh(f'r1r_pigeon_{pose}{seed}')


def flock(D, seed):
    """Pigeons on copings and roofs: runs of birds, irregular spacing, mostly facing the sun or the street."""
    r = rng(f'flock{seed}'); ms = [pigeon(p, i) for i, p in enumerate(('stand', 'stand', 'puff', 'peck', 'puff', 'stand'))]; mats, wh = [], []
    perch = [((23.58, -109.0), (23.58, -113.2), 96.665, 15), ((23.58, -116.0), (23.58, -121.0), 96.665, 9), ((23.58, -100.6), (23.58, -102.2), 96.665, 5), ((32.55, -110.2), (32.55, -114.8), 113.045, 12), ((32.55, -117.2), (32.55, -120.2), 113.045, 5),
             ((34.2, -121.32), (39.0, -121.32), 113.045, 10), ((28.58, -110.0), (28.58, -116.5), 105.03, 8), ((47.84, -115.0), (47.84, -120.6), 113.02, 13), ((47.84, -124.0), (47.84, -127.0), 113.02, 5), ((32.0, -123.5), (38.0, -123.5), 100.33, 8),
             ((35.2, -114.64), (38.6, -114.64), 115.98, 6), ((32.08, -124.5), (32.08, -128.5), 99.16, 5), ((38.4, -133.38), (42.7, -133.38), 98.36, 5), ((20.7, -101.0), (20.7, -106.0), 85.6, 0)]
    for (xa, ya), (xb, yb), z, n in perch:
        t = np.sort(np.clip(np.r_[r.normal(r.random(), .12, n//2+n % 2), r.random(n//2)], 0, 1)); L = math.hypot(xb-xa, yb-ya)
        for k in range(1, n): t[k] = max(t[k], t[k-1]+(.2+.12*r.random())/L)
        for s in t[t <= 1]: a = math.degrees(math.atan2(yb-ya, xb-xa))+(90 if r.random() < .6 else -90)+r.normal(0, 28); mats.append(M(xa+(xb-xa)*s, ya+(yb-ya)*s, z, a) @ S(.92+.16*r.random())); wh.append(r.choice([0, 1, 2, 4, 5]))
    for x, y, z, n, s in ((26.2, -104.2, ZR, 11, .55), (25.9, -123.6, ZR, 14, .75), (28.9, -129.6, ZR, 7, .5), (54.6, -114.6, ZP2, 8, .7), (34.2, -113.8, ZP1, 5, .35)):
        for _ in range(n): mats.append(M(x+r.normal(0, s), y+r.normal(0, s), z+.008, r.random()*360) @ S(.92+.16*r.random())); wh.append(r.choice([0, 3, 3, 5]))
    instances('r1r_pigeons', ms, mats, D.c, wh)


# ---------------------------------------------------------------- zones
def zone_p1(D):
    """Penthouse roof: two cedar tanks, plant room, vent cluster, gravel with bald spots, rubble drifts, pipes."""
    b = D.mb('p1'); r = b.r; z = ZP1
    D.put('tank_wood', *HERO['tank1'], z, 0, 11, r=1.82, h=3.75, leg=2.7, rise=.86, ladder_side=112, cage=False, hoops=8, **CEDAR)
    D.put('tank_wood', *HERO['tank2'], z, 4, 12, r=1.80, h=3.72, leg=2.35, rise=.86, ladder_side=74, cage=False, hoops=8, **CEDAR)
    plant_box(D.mb('plant')); vent_cluster(D)
    for x, y, w, d, mt, a in ((39.2, -115.7, 1.6, 1.9, 'roof_membrane_grey', 5), (33.75, -118.0, .9, 2.6, 'roof_tar', 0), (39.0, -119.8, 1.6, 1.1, 'roof_tar', -6), (43.6, -114.5, 1.1, 1.6, 'roof_membrane_grey', 3), (40.3, -108.8, 1.9, 1.2, 'roof_tar', 0)): patch(b, x, y, w, d, z, mt, a, .022, .12)
    for x, y, n, sx, sy in ((34.1, -109.6, 60, .28, .9), (34.25, -111.7, 46, .25, .7), (34.0, -113.6, 22, .2, .5)): rubble(b, x, y, z, n, sx, sy, ('stucco_white_dirty', 'concrete_dirty', 'brick_brown', 'stucco_grey', 'roof_tar', 'stucco_cream'), .10)
    for x, y, n, sx, sy in ((44.0, -117.4, 46, .25, 1.0), (43.9, -119.6, 38, .3, .5), (33.5, -119.9, 16, .2, .5), (39.1, -120.7, 12, .6, .12), (41.0, -107.95, 18, .7, .12)): rubble(b, x, y, z, n, sx, sy)
    rubble(b, 43.95, -115.9, z, 18, .2, .35); D.put('hatch', 42.3, -114.2, z, 90, 1, open=False); D.put('vent_pipe', 34.45, -116.2, z, 0, 0, r=.055, h=1.0); D.put('vent_goose', 39.4, -116.6, z, 200, 1); D.put('elec_box', 39.35, -108.55, z, 270, 1, w=.6, h=1.1)
    boards(b, 33.2, 34.1, -117.4, -114.9, z+.01, .14, .02, 'y', 'r1r_deck', .06); D.put('plank_pile', 33.95, -119.0, z, 86, 1, l=2.6); D.put('bucket_junk', 39.05, -117.3, z, 40, 1); D.put('pallet', 44.0, -121.0+1.0, z, 12, 0)
    K.pipe_run(D.c, W([(36.25, -118.71, z+.16), (38.6, -118.71, z+.16), (41.6, -118.3, z+.16)]), .05, 2, 51, floor=z, mat='metal_galv_dirty'); K.pipe_run(D.c, W([(39.2, -118.5, z+.14), (39.2, -115.0, z+.14), (38.95, -114.0, z+.14), (38.95, -112.0, z+.14)]), .045, 2, 52, floor=z, mat='metal_rust_dark')
    K.cable_run(D.c, W([(33.35, -120.6, z+.02), (33.35, -108.4, z+.02)]), .014, 4, 53); K.cable_run(D.c, W([(39.0, -108.6, z+.02), (41.6, -108.3, z+.02), (44.2, -108.3, z+.02)]), .014, 3, 54)
    for x, y in ((44.2, -113.2), (33.3, -108.2)): drain(b, x, y, z+.004)
    for i in range(700):                                                           # stray gravel stones at render scale
        s = .012+.03*r.random()**2; K._blob(b, (33.0+11.6*r.random(), -120.9+13.1*r.random(), z+s*.4), (s, s*.8, s*.6), ('limestone', 'concrete_dirty', 'stucco_white_dirty')[r.integers(3)], r, 5, .2, -s*.4)
    K.debris(D.c, ROOFS['P1']['poly'], z, .9, 'p1', .0, [(35.0, -114.8, 38.9, -107), (41.7, -112.2, 44.6, -108.7), (39.2, -113.1, 40.9, -110.3)])


def zone_p2(D):
    """Neighbour roof: cedar tank with pale tin cone, ribbed tower, timber deck, duct hood, junk in the NE corner."""
    b = D.mb('p2'); r = b.r; z = ZP2
    D.put('tank_wood', *HERO['tank_p2'], z, 0, 21, r=2.22, h=4.7, leg=3.2, rise=.80, roof='panel', roof_mat='roof_silver', body_mat='r1r_cedar', ladder_side=165, cage=True, hoops=9)
    ribbed_tower(D); curb_hood(D, 49.75, -121.2, z, 1.2, 1.45, 270)
    boards(b, 48.25, 57.4, -128.0, -125.35, z+.01, .145, .014, 'x', 'r1r_deck', .07); boards(b, 48.2, 49.1, -119.6, -113.2, z+.01, .14, .018, 'y', 'r1r_deck', .10)
    for x, y, w, d, mt, a in ((55.6, -112.6, 2.4, 3.1, 'roof_membrane_grey', 2), (49.4, -124.3, 2.0, 1.4, 'roof_tar', -3), (50.2, -116.6, 1.6, 2.4, 'roof_membrane_grey', 4), (55.9, -116.2, 1.9, 1.6, 'roof_tar', 0), (53.6, -107.3, 2.8, 1.1, 'roof_tar', 1), (48.9, -108.0, 1.1, 2.0, 'roof_membrane_grey', 0)): patch(b, x, y, w, d, z, mt, a)
    for y in np.arange(-124.5, -106.8, 1.04): seam(b, (48.2, y+r.normal(0, .03)), (57.4, y+r.normal(0, .03)), z, .05, 'r1r_seam', .016)
    for i, y in enumerate(np.arange(-124.4, -106.8, 1.02)): patch(b, 52.8, y, 9.0, 1.06, z, 'roof_tar' if i % 3 == 1 else 'roof_membrane_grey', 0, .010+.003*(i % 2), .02)
    for i in range(34): wash(b, 48.4+8.9*r.random(), -124.6+18*((i*.618) % 1), z, .28+.75*r.random()**1.6, ('roof_silver', 'stucco_white_dirty', 'roof_silver', 'concrete_clean')[i % 4], .018+.0003*i, .7, (48.2, 57.4, -124.8, -106.5))
    for x, y in ((56.9, -124.6), (48.6, -110.2)): drain(b, x, y, z+.03)
    for x, y, h in ((55.6, -108.6, .9), (56.3, -110.9, .6), (49.0, -117.6, .8), (54.6, -115.9, .5)): boot(b, x, y, z, .05+.02*r.random(), h, cap=r.random() < .4)
    D.put('crates', 56.2, -107.3, z, 12, 1); D.put('bucket_junk', 55.2, -107.4, z, 80, 2); D.put('gas_bottle', 57.0, -108.7, z, 30, 1); D.put('plank_pile', 54.4, -107.0, z, 3, 2); D.put('cable_spool', 57.0, -110.2, z, 40, 1); D.put('tarp', 56.1, -113.3, z, 8, 3, w=1.3, d=1.7, h=.55, mat='r1r_canvas')
    D.put('elec_box', 56.9, -118.2, z, 90, 2, w=.8, h=1.3); D.put('vent_mushroom', 55.7, -110.3, z, 0, 1, r=.32); D.put('hatch', 48.95, -112.1, z, 0, 2); D.put('sat_dish', 57.0, -126.9, z, 200, 1, r=.6); D.put('tv_aerial', 48.45, -106.75, z, 20, 1)
    K.pipe_run(D.c, W([(50.53, -113.3, z+.25), (50.53, -114.9, z+.25), (49.85, -115.6, z+.25), (49.85, -117.7, z+.25)]), .085, 2, 61, floor=z, mat='kit_insul'); K.pipe_run(D.c, W([(57.25, -107.0, z+.5), (57.25, -124.6, z+.5)]), .06, 2, 62, floor=z, mat='metal_galv')
    K.pipe_run(D.c, W([(54.3, -125.0, z+.45), (54.3, -126.8, z+.45), (55.4, -126.8, z+.45), (55.4, -123.0, z+.45), (56.4, -122.2, z+.45), (56.4, -119.0, z+.45)]), .11, 2, 63, floor=z+.1, mat='kit_insul', insul=True)
    K.cable_run(D.c, W([(48.7, -124.6, z+.02), (48.7, -109.0, z+.02), (50.0, -107.2, z+.02), (54.0, -107.0, z+.02)]), .015, 5, 64); rubble(b, 49.2, -114.6, z, 24, .5, .9, big=.1); rubble(b, 56.6, -115.6, z, 20, .3, .8, big=.1); rubble(b, 55.9, -108.2, z, 30, .7, .5, big=.13)
    K.debris(D.c, ROOFS['P2']['poly'], z+.028, 1.0, 'p2', .03, [(50.2, -125.2, 54.0, -117.6), (48.0, -129, 57.6, -125.2)]); K.debris(D.c, W2(48.4, 57.3, -127.9, -125.4), z+.115, .8, 'p2d', 0.)


def W2(x0, x1, y0, y1): return [p[:2] for p in W([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)])]


def zone_r1(D):
    """Main roof: patched membrane, condensers at the north end, kit along the parapet, hooded vent and penetrations further south."""
    b = D.mb('r1'); r = b.r; z = ZR; F = D.mb('r1_felt')
    for i in range(24):                                                            # repairs, biggest first, each 1.5 mm higher so laps never fight
        w, d = 2.6*(1-.028*i)*(.6+.7*r.random()), 2.9*(1-.028*i)*(.5+.8*r.random()); y = -99.5-37.5*((i*.618) % 1); x = 25.2+w*.3+r.random()*(1.6 if -121 < y < -105 else 4.6)
        patch(F, x, y, w, d, z, MEMBRANE[i % 8], r.normal(0, 4), .006+.0009*i)
    for i in range(30):                                                            # sun-bleached aluminium / cement wash worn through in islands
        y = -98.9-39.5*((i*.618+.11) % 1); nar = -121 < y < -105; wash(F, 25.0+r.random()*(1.9 if nar else 5.6), y, z, .7+1.1*r.random(), ('stucco_cream', 'stucco_white_dirty', 'concrete_clean')[i % 3], .030+.0004*i, 1.2, (24.95, 27.35 if nar else 31.45, -138.4, -98.5))
    for i, y in enumerate(np.arange(-137.8, -99, 3.1)): seam(F, (24.95, y), (27.3 if -121 < y < -105 else 31.4, y+r.normal(0, .06)), z+.043, .06, 'r1r_seam' if i % 4 == 1 else 'roof_membrane_grey')
    for x, a, c_ in ((26.35, -104.5, -99.2), (26.2, -137.5, -121.5), (29.1, -137.8, -123.6)): seam(F, (x, a), (x+.05, c_), z+.044, .055, 'roof_membrane_grey')
    for i in range(12): splat(F, 25+6*r.random(), -122.5-15*r.random() if i % 3 else -99-7*r.random(), z+.042, .08+.2*r.random()**2)
    for k, (x, y) in enumerate((HERO['split1'], HERO['split2'])):                  # side-by-side condensers on a steel sleeper frame
        D.put('condenser', x, y, z+.30, 90*k, 3+k, w=1.62, h=1.05)
        for q in (-.6, .6): b.ibeam((x+q, y-1.05, z+.2), (x+q, y+1.05, z+.2), .12, .17, 'metal_rust_dark', .012)
        for q in (-.85, .85): b.cbox((x, y+q, z+.06), (1.75, .16, .12), 'wood_plank', .01)
        b.box((x-.5, y-.98, z+.5), (x+.1, y-.84, z+1.0), 'metal_grey', .012); b.tube([(x+.35, y-.82, z+.55), (x+.35, y-1.15, z+.5), (x+.35, y-1.3, z+.08), (x-.6, y-1.6, z+.08), (24.9, y-1.9, z+.08)], .03, 'kit_insul', 8, .15); b.tube([(x+.45, y-.82, z+.5), (x+.45, y-1.1, z+.45), (x+.5, y-1.4, z+.05), (x-.5, y-1.72, z+.05), (24.95, y-2.05, z+.05)], .016, 'metal_rust', 6, .15)
    D.put('tarp', 27.15, -99.75, z, 4, 5, w=1.25, d=1.1, h=.5, mat='r1r_canvas'); D.put('gas_bottle', 31.3, -98.9, z, 0, 2, n=2); D.put('pallet', 32.3, -100.6, z, 20, 1)
    b.ring((26.9, -102.1, z+.04), .30, .23, .05, 'metal_rust_dark', 24); b.cyl((26.9, -102.1, z+.04), (26.9, -102.1, z+.055), .24, 'metal_dark', 20); splat(F, 26.9, -102.1, z+.04, .6)      # floor drain cover seen beside the units
    b.tube([(30.6, -98.75, z+.05), (30.6, -98.75, z+.55), (34.0, -98.75, z+.55), (34.0, -98.75, z+.05)], .05, 'metal_white', 12, .15); K.railing(D.c, W([(31.9, -104.9, z), (31.9, -101.4, z), (34.2, -101.4, z)]), 1.05, 71, mat='metal_galv_dirty')
    for x, y, s in ((25.75, -105.9, 0), (26.35, -118.8, 0), (27.1, -131.0, 0)): drain(b, x, y, z+.04); b.tube([(24.1, y+.2, z+.06), (x-.35, y+.05, z+.05)], .025, 'metal_rust_dark', 6)
    curb_hood(D, 27.55, -134.9, z, 1.25, 1.45, 0); D.put('vent_goose', 26.1, -121.75, z, 250, 2, r=.115, h=.95, mat='metal_white'); D.put('vent_goose', 27.35, -105.1, z, 120, 2, r=.115, h=.95, mat='metal_white')
    b.box((-.3, -.22, 0), (.3, .22, .5), 'metal_dark', .015, T(26.85, -110.2, z+.04) @ R(34) @ R(14, 'y')); b.box((-.26, -.235, .05), (.26, -.215, .45), 'metal_rust', .004, T(26.85, -110.2, z+.04) @ R(34) @ R(14, 'y'))   # dumped control cabinet
    for x, y, h, cp in ((30.4, -125.9, .8, 1), (25.55, -127.9, .55, 0), (29.6, -131.8, .9, 1), (26.4, -115.6, .6, 0), (30.7, -103.1, .7, 1), (28.3, -125.2, .4, 0), (33.6, -135.2, .9, 1)): boot(b, x, y, z+.03, .045+.03*r.random(), h, cap=bool(cp))
    D.put('hatch', 30.55, -134.9, z, 90, 3); D.put('vent_mushroom', 29.0, -137.1, z, 0, 2, r=.38, h=.75); D.put('turbine', 30.6, -129.1, z, 0, 2, r=.26, h=.75)
    K.ladder(D.c, *W([(31.35, -128.1, z)]), *W([(31.62, -128.1, ZA+.65)]), out=(-1, 0, 0), seed=72); K.ladder(D.c, *W([(30.95, -121.9, z)]), *W([(31.2, -121.9, ZB+.35)]), out=(-1, 0, 0), seed=73, mat='metal_rust')
    stepladder(b, 25.35, -125.2, z+.04, 94, 1.9, flat=True); D.put('plank_pile', 25.6, -130.1, z, 88, 3, l=3.0); D.put('bucket_junk', 30.6, -124.3, z, 10, 1); D.put('crates', 30.9, -131.6, z, 8, 2); D.put('cable_spool', 30.2, -127.3, z, 20, 2)
    D.put('gas_bottle', 31.1, -126.2, z, 90, 1); D.put('pallet', 25.75, -133.2, z+.03, 84, 1); chair(b, 26.75, -103.75, z+.04, 150); chair(b, 27.7, -103.1, z+.04, 205); chair(b, 29.6, -126.9, z+.04, 60, True); stepladder(b, 26.0, -107.9, z+.04, 20, 1.8, flat=True)
    K.cable_run(D.c, W([(25.3, -101.7, z+.05), (25.45, -110.8, z+.05), (25.5, -117.0, z+.05)]), .014, 4, 74); K.cable_run(D.c, W([(31.2, -124.2, z+.05), (30.8, -133.0, z+.05), (35.2, -137.6, z+.05), (44.0, -137.9, z+.05)]), .016, 6, 75); K.cable_run(D.c, W([(26.3, -121.0, z+.05), (29.0, -124.6, z+.05), (31.8, -125.0, z+.05)]), .018, 3, 76)
    K.pipe_run(D.c, W([(25.3, -138.9, z+.2), (47.0, -138.9, z+.2)]), .075, 3, 77, floor=z, mat='metal_galv_dirty'); K.pipe_run(D.c, W([(31.2, -102.2, z+.2), (31.2, -105.2, z+.2)]), .05, 2, 78, floor=z, mat='metal_rust')
    rubble(b, 27.0, -122.0, z+.03, 26, .7, .8, big=.09); rubble(b, 31.0, -124.8, z+.02, 34, .25, 1.6, big=.10); rubble(b, 25.0, -110.0, z+.02, 26, .12, 4.0, ('brick_tan', 'concrete_dirty', 'limestone'), .07); rubble(b, 25.0, -128.0, z+.02, 30, .12, 4.5, ('brick_tan', 'concrete_dirty', 'limestone'), .07); rubble(b, 33.5, -97.6, z, 14, .4, .2, big=.08)
    P = W2(24.1, 27.3, -138.6, -98.4); K.debris(D.c, P, z+.045, .5, 'r1w', .03); K.debris(D.c, W2(27.3, 31.8, -138.6, -121.0), z+.045, .6, 'r1s', .03); K.debris(D.c, W2(27.3, 47.3, -105.2, -98.5), z+.03, .9, 'r1n', .04)


def zone_east(D):
    """R1 main roof behind the annexes and P2 (shade): service yard with plant, pipework, stacks, railings; the south tank."""
    b = D.mb('east'); r = b.r; z = ZR
    for i in range(16): patch(b, 47+24*r.random(), -138+7.5*r.random(), 1+2.5*r.random(), 1+2*r.random(), z, MEMBRANE[r.integers(8)], r.normal(0, 4), .007+.002*i)
    for i in range(12): patch(b, 59.8+11*r.random(), -129+11*r.random(), 1+2.5*r.random(), 1+2*r.random(), z, MEMBRANE[r.integers(8)], r.normal(0, 4), .007+.002*i)
    for i, y in enumerate(np.arange(-138, -118, 3.1)): seam(b, (59.0 if y > -129 else 43.5, y), (71.3, y+.05), z+.042, .07, 'r1r_seam' if i % 3 == 0 else 'roof_membrane_grey')
    for x, y in ((52.0, -134.4), (63.0, -121.5), (36.6, -136.0)): drain(b, x, y, z+.04)
    D.put('chiller_bank', 64.2, -125.6, z, 0, 5, w=4.4, d=4.4, h=1.5, n=(2, 2), guard=False); D.put('rtu', 50.2, -135.9, z, 92, 2); D.put('rtu', 68.6, -134.6, z, 4, 3, w=2.0, d=4.0); D.put('bulkhead', 69.4, -121.6, z, 180, 2, w=3.0, d=4.0, h=2.7, mat_wall='brick_brown')
    D.put('stack', 59.9, -131.9, z, 12, 1); D.put('exhaust_hood', 63.2, -133.8, z, 180, 2); D.put('skylight_ridge', 55.6, -136.6, z, 90, 1); D.put('vent_mushroom', 45.1, -135.2, z, 0, 1, r=.4); D.put('vent_goose', 46.5, -132.3, z, 45, 1); D.put('turbine', 60.4, -119.2, z, 0, 1)
    D.put('tarp', 66.3, -130.2, z, 20, 2, w=2.2, d=2.6, mat='r1r_canvas'); D.put('crates', 46.2, -130.6, z, 20, 3); D.put('plank_pile', 45.0, -127.3, z, 88, 1); D.put('pallet', 61.3, -136.2, z, 33, 1); D.put('bucket_junk', 57.6, -133.4, z, 0, 2); D.put('whips', 70.8, -138.6, z, 0, 1)
    K.duct_run(D.c, W([(51.9, -136.0, z+.75), (57.4, -134.6, z+.75), (57.4, -132.0, z+.75), (62.1, -128.2, z+.75)][:1]+[(57.8, -136.0, z+.75), (57.8, -130.2, z+.75), (62.0, -130.2, z+.75), (62.0, -127.8, z+.75)]), .8, .55, 81, floor=z)
    K.railing(D.c, W([(47.9, -132.4, z), (47.9, -138.3, z), (54.4, -138.3, z)]), 1.05, 82, mat='metal_galv_dirty'); K.railing(D.c, W([(59.0, -129.2, z), (59.0, -117.6, z), (71.2, -117.6, z)]), 1.05, 83, mat='metal_galv')
    K.pipe_run(D.c, W([(60.2, -129.5, z+.22), (60.2, -120.0, z+.22), (66.4, -120.0, z+.22)]), .09, 3, 84, floor=z, mat='kit_insul', insul=True); K.pipe_run(D.c, W([(40.2, -134.6, z+.18), (40.2, -138.0, z+.18)]), .07, 3, 85, floor=z, mat='metal_galv'); K.pipe_run(D.c, W([(44.0, -136.3, z+.2), (48.5, -136.3, z+.2), (48.5, -133.3, z+.2), (56.0, -133.3, z+.2)]), .06, 4, 86, floor=z, mat='metal_rust_dark')
    K.steel_grid(D.c, (X @ np.array([60.6, -129.0, z, 1]))[:3], 2, 1, 2.6, 2.4, 2.6, 87, beam=.2, joists=3, plates=.2)
    rubble(b, 47.1, -126, z, 30, .2, 2.0, big=.1); rubble(b, 46.8, -114, z, 40, .25, 4, ('stucco_white_dirty', 'concrete_dirty', 'brick_brown'), .11)
    K.debris(D.c, W2(43.2, 71.4, -138.4, -131.0), z+.03, .9, 'e1', .05); K.debris(D.c, W2(59.2, 71.4, -130.8, -117.4), z+.03, .9, 'e2', .05); K.debris(D.c, W2(32.2, 43.0, -139.2, -134.0), z+.01, 1.1, 'e3', .04)
    D.put('tank_wood', *HERO['tank_s'], z, 0, 31, r=2.15, h=4.4, leg=3.1, rise=.74, ladder_side=60, hoops=9, **CEDAR)


def zone_annex(D):
    """Flat roofs of the two brick annexes, P1's base ledge and the BOX tray."""
    b = D.mb('annex'); r = b.r; z = ZA
    for k, (x, w) in enumerate(((39.2, 1.62), (41.32, 1.62))):                     # the two long pale units with a dark gap between them
        y0, y1 = -127.85, -124.65; zb = z+.22; zt = z+1.22-k*.06
        for y in (y0+.4, y1-.4): b.ibeam((x-w/2-.12, y, z+.11), (x+w/2+.12, y, z+.11), .13, .2, 'metal_rust_dark', .012)
        b.box((x-w/2, y0, zb), (x+w/2, y1, zt-.05), 'metal_galv_dirty', .02); n = 3
        for i in range(n): a, c_ = y0+(y1-y0)*i/n, y0+(y1-y0)*(i+1)/n; b.box((x-w/2-.03, a+.004, zt-.05), (x+w/2+.03, c_-.004, zt), 'metal_white', .012); b.box((x-w/2-.012, a+.1, zb+.12), (x-w/2+.01, c_-.1, zt-.14), 'metal_white', .006); b.box((x-.28, a+.35, zt), (x+.28, c_-.35, zt+.02), 'metal_galv', .006)
        b.box((x-w/2+.1, y0-.02, zb+.1), (x+w/2-.1, y0+.02, zt-.15), 'interior_dark'); [b.box((x-w/2+.1, y0-.045, zb+.13+i*.075), (x+w/2-.1, y0-.01, zb+.165+i*.075), 'metal_louvre_dark', 0, None, .5) for i in range(9)]
    b.tube([(38.35, -124.5, z+.62), (37.75, -124.4, z+.62), (37.45, -125.3, z+.62), (37.35, -126.7, z+.62), (37.75, -127.35, z+.62), (38.4, -127.2, z+.62)], .27, 'metal_galv', 20, .7)
    for p, d in _arc([(38.35, -124.5, z+.62), (37.75, -124.4, z+.62), (37.45, -125.3, z+.62), (37.35, -126.7, z+.62), (37.75, -127.35, z+.62), (38.4, -127.2, z+.62)], .42): K._torus(b, (0, 0, 0), .278, .018, 'metal_galv_dirty', 20, 5, K._facing(p, d))
    for y in (-125.4, -126.5): b.beam((37.1, y, z), (37.1, y, z+.4), .05, .05, 'metal_rust'); b.beam((37.75, y, z), (37.75, y, z+.4), .05, .05, 'metal_rust'); b.beam((37.05, y, z+.36), (37.8, y, z+.36), .05, .05, 'metal_rust')
    K.pipe_run(D.c, W([(43.4, -128.2, z+.2), (43.4, -124.2, z+.2)]), .06, 3, 91, floor=z, mat='metal_galv'); D.put('vent_goose', 44.9, -127.6, z, 30, 1); D.put('vent_mushroom', 44.8, -125.3, z, 0, 1, r=.3, h=.6); D.put('skylight_pyramid', 34.9, -125.7, z, 3, 1, w=1.4); D.put('bucket_junk', 33.1, -124.6, z, 0, 1); D.put('plank_pile', 34.1, -128.1, z, 2, 2, l=2.6)
    for x, y, w, d, mt in ((34.2, -126.6, 2.2, 2.6, 'roof_membrane_grey'), (36.4, -124.9, 1.3, 1.6, 'roof_silver'), (44.6, -126.4, 1.8, 2.2, 'roof_membrane_grey'), (33.0, -128.0, .9, 1.0, 'roof_silver')): patch(b, x, y, w, d, z, mt, r.normal(0, 4), .008+.002*(x % 3))
    for y in (-124.7, -126.0, -127.4): seam(b, (32.4, y), (45.8, y+.05), z+.016, .08)
    for x, y in ((32.7, -126.9), (45.6, -124.3)): drain(b, x, y, z+.004)
    boot(b, 35.9, -127.6, z, .06, .8, cap=True); boot(b, 33.3, -126.2, z, .045, .5)
    z = ZC; cx, cy = 40.0, -131.6                                                  # annex B: short brick flue with terracotta pots
    b.box((cx-.42, cy-.42, z), (cx+.42, cy+.42, z+1.15), 'stucco_cream', .015); b.box((cx-.5, cy-.5, z+1.15), (cx+.5, cy+.5, z+1.27), 'limestone', .02); b.box((cx-.55, cy-.55, z), (cx+.55, cy+.55, z+.06), 'roof_tar')
    for x, y, h in ((-.2, -.18, .48), (.2, -.16, .36), (0, .2, .55)): b.cyl((cx+x, cy+y, z+1.25), (cx+x, cy+y, z+1.27+h), .15, 'terracotta', 14, .12); b.ring((cx+x, cy+y, z+1.24+h), .15, .095, .07, 'terracotta', 14); b.cyl((cx+x, cy+y, z+1.25+h), (cx+x, cy+y, z+1.28+h), .096, 'interior_dark', 12)
    patch(b, 41.3, -130.6, 1.4, 1.9, z, 'roof_membrane_grey', 3); D.put('condenser', 41.9, -132.4, z, 0, 5, w=.9, h=.85); boot(b, 41.9, -130.0, z, .05, .6, cap=True); K.cable_run(D.c, W([(41.9, -131.9, z+.02), (41.6, -129.6, z+.02), (38.9, -129.5, z+.02)]), .014, 3, 92)
    z = ZB                                                                         # ledge around P1
    D.put('split_unit', 33.4, -122.4, z, 0, 1); D.put('split_unit', 34.7, -122.4, z, 0, 2); D.put('gas_bottle', 36.7, -122.6, z, 0, 2, n=2); D.put('crates', 46.6, -120.2, z, 90, 1); D.put('plank_pile', 32.2, -117.3, z, 89, 1, l=2.8); D.put('vent_pipe', 46.4, -115.0, z, 0, 1)
    K.pipe_run(D.c, W([(32.15, -121.6, z+.16), (32.15, -108.0, z+.16)]), .05, 2, 93, floor=z, mat='metal_galv_dirty'); rubble(b, 32.2, -113, z, 46, .1, 3.2, big=.08); rubble(b, 36, -122.9, z, 30, 1.8, .12, big=.07); rubble(b, 46.3, -113, z, 40, .4, 4, big=.1)
    for x, y, w, d, mt in ((35.4, -122.2, 2.6, 1.2, 'roof_tar'), (46.2, -110.5, 1.6, 2.4, 'roof_tar'), (46.2, -118, 1.4, 2.0, 'roof_silver')): patch(b, x, y, w, d, z, mt)
    for n, dn in (('ANNEX_A', 1.1), ('ANNEX_B', 1.2), ('P1_base', .9)): q = ROOFS[n]; K.debris(D.c, q['poly'], q['z']+.012, dn, n, .05, [(33, -121.2, 44.8, -107.4), (37.2, -123.1, 45.9, -121)] if n == 'P1_base' else [(37.1, -128, 42.3, -124.4)] if n == 'ANNEX_A' else [])
    q = ROOFS['BOX_tray']; K.debris(D.c, q['poly'], q['z']+.004, 1.2, 'tray', .04, [(29.5, -114.5, 32.2, -107.7)]); rubble(b, 29.1, -110.5, ZT, 60, .16, 2.2, ('stucco_white_dirty', 'concrete_dirty', 'plastic_white', 'metal_rust'), .10); rubble(b, 30.0, -117.2, ZT, 46, .6, .35, ('stucco_white_dirty', 'concrete_dirty', 'plastic_white', 'metal_rust'), .10)
    D.put('bucket_junk', 31.5, -115.7, ZT, 0, 1); K.cable_run(D.c, W([(30.2, -114.6, ZT+.02), (29.6, -117.4, ZT+.02)]), .016, 4, 94)


def zone_terraces(D):
    """Street terraces: the lived-in bits: pots, planters, chairs, ladders, a dead aerial, condensers."""
    b = D.mb('terraces'); r = b.r
    for x, y, rr, h, mt in ((21.2, -96.0, .2, .6, 'terracotta'), (21.25, -95.4, .15, .4, 'terracotta'), (22.95, -92.7, .22, .75, 'concrete_dirty'), (22.9, -93.4, .16, .4, 'terracotta'), (18.75, -90.6, .18, .55, 'terracotta'), (18.8, -91.2, .14, .35, 'metal_rust')): pot(b, x, y, Z1 if x > 20.6 else Z2, rr, h, 60, mt)
    for y in (-101.2, -103.3, -112.9, -121.0, -122.3): pot(b, 21.86, y, Z1, .13+.05*r.random(), .3+.3*r.random(), 50, ('terracotta', 'plastic_white', 'concrete_dirty')[r.integers(3)])
    for x, y, z, a in ((21.85, -108.6, Z1, 90), (21.85, -115.4, Z1, 90), (21.2, -94.2, Z1, 90), (18.75, -93.4, Z2, 90)): planter(b, x, y, z, 1.15, a)
    chair(b, 22.2, -94.4, Z1, 250); chair(b, 22.1, -95.6, Z1, 300); chair(b, 19.5, -92.0, Z2, 200); chair(b, 19.6, -94.7, Z2, 20, True); chair(b, 22.1, -102.4, Z1, 270); chair(b, 22.1, -120.2, Z1, 260)
    D.put('crates', 22.55, -97.3, Z1, 12, 2); D.put('split_unit', 22.9, -95.9, Z1, 270, 1); D.put('split_unit', 20.05, -90.9, Z2, 270, 2); D.put('bucket_junk', 19.9, -95.3, Z2, 0, 2); stepladder(b, 22.35, -110.2, Z1, 88, 1.8); stepladder(b, 19.0, -95.3, Z2, 60, 1.7)
    for y in (-105.5, -118.4, -127.0): D.put('split_unit', 22.95, y, Z1+.14, 270, 1+int(-y) % 2)
    for y in (-100.2, -106.2): b.cyl((21.8, y, Z1), (21.8, y, Z1+1.62), .02, 'metal_galv', 8); b.cbox((21.8, y, Z1+.06), (.3, .3, .12), 'concrete_dirty', .015); b.beam((21.8, y-.22, Z1+1.5), (21.8, y+.22, Z1+1.5), .025, .025, 'metal_galv')
    b.tube([(21.8, -100.2, Z1+1.5), (21.8, -103.0, Z1+1.35), (21.8, -106.2, Z1+1.5)], .006, 'plastic_white', 5)
    for y, w_, mt in ((-101.6, .5, 'kit_paper'), (-102.4, .7, 'r1r_web'), (-104.3, .62, 'kit_paper')): b.grid((21.8, y, Z1+.72), (0, -w_, 0), (0, 0, .66), 8, 8, mt, lambda u, v: np.stack([.05*np.sin(u*9+y)*(1-v), 0*u, 0*u], 1)); b.grid((21.812, y-w_, Z1+.80), (0, w_, 0), (0, 0, .58), 8, 8, mt, lambda u, v: np.stack([.05*np.sin((1-u)*9+y)*(1-v), 0*u, 0*u], 1))
    for x, n in (('R1_T1_wing', 1.6), ('R1_T2_wing', 1.8), ('R1_T1', 1.4), ('R1_T2', 1.2)): K.debris(D.c, ROOFS[x]['poly'], ROOFS[x]['z'], n, x, .03)


def build(pigeons: bool = True, seed: int = 7) -> None:
    """Build all roof dressing into collection('r1_roof')."""
    D = Dress(collection('r1_roof'))
    for z in (zone_p1, zone_p2, zone_r1, zone_east, zone_annex, zone_terraces): z(D)
    if pigeons: flock(D, seed)
    D.flush(); print('[r1_roof] baked tris', {n: b.ntris for n, b in D.b.items()}, 'objects', len(D.c.objects))
