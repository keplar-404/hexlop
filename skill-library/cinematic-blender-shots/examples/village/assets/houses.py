"""Timber and plaster houses with deep snow on the roofs. Fifteen designs, every plank, baluster, shutter and icicle its own part, placed on the plots of lib/valley.py."""
from functools import lru_cache
from lib.core import *
from lib import valley as V


def slope_frame(s, zr, p):
    """x along the ridge, y down the slope, z out of the roof; side s = +1 or -1"""
    c, n = math.cos(p), math.sin(p); m = np.eye(4); m[:3, 0] = (s, 0, 0); m[:3, 1] = (0, s*c, -n); m[:3, 2] = (0, s*n, c); m[:3, 3] = (0, 0, zr); return m


def snow_blanket(b, Lr, A, zr, p, depth, seed, holes=(), slid=0., cell=.13, mat='snow_roof'):
    """one quilt over the ridge and down both sides: round lips at the edges, sagging at the eaves, bare where it slid off or a chimney is warm"""
    X, S = Lr/2+.14, A+.20; nu, nv = int(2*X/cell), int(2*S/cell); c, n = math.cos(p), math.sin(p); k = rng(seed).uniform(0, 400, 2)
    def fn(u, v):
        x, s = (u*2-1)*X, (v*2-1)*S; wob = .10*V.fb(x+k[0], s+k[1], 1.7, 'edge', 2); ee, eg = S-np.abs(s)+wob, X-np.abs(x)+wob*.7; f = lambda e, w: np.sqrt(np.clip(1-(1-np.clip(e/w, 0, 1))**2, 0, 1))
        th = depth*(1 + .30*V.fb(x+k[0], s+k[1], 4.2, 'th', 3) + .10*V.fb(x+k[1], s, .9, 'th2', 2))*f(ee, .42)*f(eg, .36); th = th*(1 + .10*np.sin(6.3*(np.abs(s)*.55 + .35*V.fb(x+k[0], s+k[1], 3.1, 'rip', 2)))*V.ss(.2, 1.5, ee)); bare = np.zeros_like(x)
        if slid: e = V.fb(x+k[0], 3*np.sign(s)+k[1], 5.5, 'slid', 3); lim = S*(1 - slid*np.clip(.5+e, 0, 1.2)); bare = np.maximum(bare, V.ss(0, .28, np.abs(s)-lim + .10*V.fb(x, s, .7, 'rag', 2)))
        for hx, hs, rad in holes: bare = np.maximum(bare, 1-V.ss(rad*.8, rad*1.35, np.hypot(x-hx, (s-hs)*np.where(s*np.sign(hs) > abs(hs), .55, 1)) + .16*V.fb(x+k[0], s, .8, 'hole', 2)))
        th = th*(1-bare) - .10*bare; sm = np.sqrt(s*s+.09)-.3; ny, nz = n*np.tanh(s/.4), c + (1-c)*np.exp(-(s/.4)**2); sag = .10*np.clip(1-ee/.6, 0, 1)**2
        return np.c_[x, s*c + ny*th, zr - sm*n + nz*th - sag]
    b.grid((0, 0, 0), (1e-9, 0, 0), (0, 1e-9, 0), nu, nv, mat, fn)


def slab(b, q, t, mat, rnd=None):
    """a thin solid from four corners, pushed out by vector t"""
    q = np.asarray(q, float); b.add(np.vstack([q, q+np.asarray(t, float)]), [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat, None, rnd)


def window(b, M, x, z, w, h, shut=None, frame='paint_cream', snow=True, y=-.06):
    m = M @ T(x, y, z); k = b.r.random(); t = .07
    b.quad(*[(m @ [a, -.015, q, 1])[:3] for a, q in ((-w/2, 0), (w/2, 0), (w/2, h), (-w/2, h))], 'win', 'unit', k)
    for lo, hi in (((-w/2-t, -.08, -t), (w/2+t, .02, 0)), ((-w/2-t, -.08, h), (w/2+t, .02, h+t)), ((-w/2-t, -.08, 0), (-w/2, .02, h)), ((w/2, -.08, 0), (w/2+t, .02, h)), ((-.028, -.06, 0), (.028, 0, h)), ((-w/2, -.055, h*.62), (w/2, 0, h*.62+.045))): b.box(lo, hi, frame, 0, m, k)
    b.box((-w/2-.16, -.22, -t-.06), (w/2+.16, .02, -t), frame, 0, m)
    if snow: b.box((-w/2-.15, -.23, -t), (w/2+.15, -.05, -t+.05+.08*b.r.random()), 'snow_roof', .02, m)
    if shut:
        for s in (-1, 1):
            sw = min(w*.5, .55); x0 = s*(w/2+t+.02); q = b.r.random()
            for j in range(4): b.box((x0+s*sw*j/4, -.075, -.03), (x0+s*(sw*(j+1)/4-.012), -.03, h+.03), shut, 0, m, q + .05*j)
            for zz in (.18, h-.25): b.box((x0, -.095, zz), (x0+s*sw, -.075, zz+.09), shut, 0, m, q)


def balcony(b, M, L, z, r, wood, d=1.25):
    b.box((-L/2, -d, z-.16), (L/2, 0, z), wood, 0, M)
    for x in np.linspace(-L/2+.2, L/2-.2, int(L/1.6)+1): b.box((x-.07, -d-.12, z-.34), (x+.07, 0, z-.16), wood, 0, M)
    for x in np.arange(-L/2+.06, L/2-.05, .155): b.box((x-.055, -d-.02, z+.05), (x+.055, -d+.015, z+.95), wood, 0, M)
    b.box((-L/2-.04, -d-.06, z+.93), (L/2+.04, -d+.08, z+1.02), wood, 0, M)
    for s in (-1, 1):
        for y in np.arange(-d+.1, -.05, .16): b.box((s*L/2-.02, y-.055, z+.05), (s*L/2+.02, y+.055, z+.95), wood, 0, M)
        b.box((s*L/2-.06, -d, z+.93), (s*L/2+.06, 0, z+1.02), wood, 0, M)
    x = -L/2
    while x < L/2-.3: w = r.uniform(.6, 1.9); e = min(x+w, L/2); b.box((x, -d-.09, z+1.02), (e-.01, -d+.11, z+1.02+r.uniform(.09, .20)), 'snow_roof', .035, M); x = e + (r.uniform(.1, .5) if r.random() < .25 else 0)
    b.box((-L/2+.05, -d+.1, z), (L/2-.05, -.2, z+r.uniform(.08, .22)), 'snow_roof', .04, M)


def icicles(b, x0, x1, y, z, r, n, M=None):
    c = r.uniform(x0, x1, max(n//9, 2)); X = np.clip(c[r.integers(0, len(c), n)] + r.normal(0, .55, n), x0, x1)
    for x in X: h = r.gamma(2.2, .12)+.06; p = np.array([x, y+r.normal(0, .03), z]); b.cyl(p+[0, 0, .05], p-[0, 0, min(h, .95)], .014+.018*h, 'ice', 5, 0, False)


def chimney(b, x, s, zr, p, r, mat='plaster', tall=1.25, w=.78):
    """stands on the slope at (x along the ridge, s down the slope); returns the top centre"""
    y, z0 = s*math.cos(p), zr-abs(s)*math.sin(p); top = zr+tall; k = r.random(); b.box((x-w/2, y-w/2, z0-1), (x+w/2, y+w/2, top), mat, .02, None, k); b.box((x-w/2-.07, y-w/2-.07, top-.22), (x+w/2+.07, y+w/2+.07, top-.06), 'limestone', .02)
    for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)): b.box((x+a*w*.36-.07, y+c*w*.36-.07, top), (x+a*w*.36+.07, y+c*w*.36+.07, top+.26), mat, 0, None, k)
    b.box((x-w/2-.10, y-w/2-.10, top+.26), (x+w/2+.10, y+w/2+.10, top+.34), 'limestone', .015); e = w/2+.10
    b.grid((x-e, y-e, top+.335), (2*e, 0, 0), (0, 2*e, 0), 12, 12, 'snow_roof', lambda u, v: np.c_[0*u, 0*u, .30*np.sqrt(np.clip(1-(2*u-1)**4, 0, 1)*np.clip(1-(2*v-1)**4, 0, 1))])
    b.box((x-w/2+.05, y-w/2+.05, top-.05), (x+w/2-.05, y+w/2-.05, top+.02), 'interior_dark'); return (x, y, top+.18)


def roof(b, L, W, zr, p, ov, og, r, depth, slid, holes, seed, wood='timber_dark'):
    A = (W/2+ov)/math.cos(p); Lr = L+2*og
    for s in (-1, 1):
        m = slope_frame(s, zr, p); b.box((-Lr/2, 0, -.17), (Lr/2, A, -.03), wood, 0, m)
        for x in np.arange(-Lr/2+.25, Lr/2-.1, .85): b.box((x-.06, A-ov/math.cos(p)-.1, -.33), (x+.06, A-.02, -.17), wood, 0, m)
        for x in (-Lr/2, Lr/2): b.box((x-.035, 0, -.32), (x+.035, A+.04, .05), wood, 0, m); b.box((x-.06, 0, -.10), (x+.06, A+.04, .07), wood, 0, m)
        hs = [h for h in holes if np.sign(h[1]) == s or abs(h[1]) < .5]
        for j, y in enumerate(np.arange(.1, A-.1, .30)):                                          # shingles only where the snow may be gone
            x = -Lr/2 + r.uniform(0, .25)
            while x < Lr/2:
                w = r.uniform(.17, .34)
                if (slid and y > A*(1-slid*1.3)-.6) or any(math.hypot(s*(x+w/2)-h[0], y-abs(h[1])) < h[2]*2.4 for h in hs): dz = r.uniform(0, .014); slab(b, [(m @ [q, e, g, 1])[:3] for q, e, g in ((x, y, -.02+dz), (min(x+w-.012, Lr/2), y, -.02+dz), (min(x+w-.012, Lr/2), y+.38, .012+dz), (x, y+.38, .012+dz))], m[:3, 2]*.022, 'shingle')
                x += w
        for y in (.25, A*.5, A-ov/math.cos(p)-.15):                                                 # purlin ends under the gables
            for x in (-1, 1): b.box((x*(L/2-.2), y-.10, -.42), (x*(Lr/2-.12), y+.10, -.17), wood, 0, m)
        e = (m @ [0, A+.10, -.03, 1])[:3]; icicles(b, -Lr/2+.1, Lr/2-.1, e[1], e[2], r, int(Lr*5.5))
    snow_blanket(b, Lr, A, zr, p, depth, seed, holes, slid); return A


def walls(b, L, W, H1, H, zr, p, r, wood, log, plast='plaster'):
    """plaster ground floor, boards or logs above, upright boards in the gables. Returns the four wall frames (x along the wall, -y out)"""
    F_ = [(T(0, -W/2, 0), L), (T(L/2, 0, 0) @ R(90), W), (T(0, W/2, 0) @ R(180), L), (T(-L/2, 0, 0) @ R(-90), W)]
    b.box((-L/2, -W/2, -4), (L/2, W/2, H1), plast, .03); b.box((-L/2-.06, -W/2-.06, -4), (L/2+.06, W/2+.06, .55), 'limestone', .03); b.box((-L/2+.06, -W/2+.06, H1-.1), (L/2-.06, W/2-.06, H), wood)
    for i, (M, l) in enumerate(F_):
        h = .235 if log else .19; x1 = l/2 + (.30 if log else .03)
        for j, z in enumerate(np.arange(H1, H-.02, h)):
            x = -x1
            while x < x1-.01: e = min(x + r.uniform(3, 5.5), x1); e = x1 if x1-e < 1 else e; y = r.uniform(0, .012); b.box((x, -.055-y-(.03 if log else 0), z+(h/2 if log and i % 2 else 0)), (e-.006, .07, z+h-.014+(h/2 if log and i % 2 else 0)), wood, .03 if log else 0, M); x = e
        b.box((-l/2-.1, -.12, H1-.14), (l/2+.1, .05, H1), wood, .02, M)
        if i % 2:                                                                                   # gable
            for x in np.arange(-l/2+.04, l/2-.05, .205):
                z0, za, zb = H-.1, zr-.2-abs(x)*math.tan(p), zr-.2-abs(x+.195)*math.tan(p)
                if min(za, zb) > z0: y = -.04-r.uniform(0, .02); slab(b, [(M @ [a, y, q, 1])[:3] for a, q in ((x, z0), (x+.195, z0), (x+.195, zb), (x, za))], M[:3, 1]*.06, wood)
            core = [(M @ [a, .03, q, 1])[:3] for a, q in ((-l/2, H), (l/2, H), (0, zr-.1))]; b.add(core, [0, 1, 2], wood)
    return F_


SPECIAL = {10: dict(L=19.5, W=12.2, H=8.4), 11: dict(L=13., W=8.4, H=4.2, H1=.9, barn=1), 12: dict(L=9., W=6.4, H=3.0, H1=.5, barn=1), 13: dict(L=5.2, W=4.0, H=2.2, H1=.3, barn=1), 14: dict(L=17., W=11., H=8.2)}


@lru_cache(maxsize=None)
def design(i):
    r = rng(('house', i)); L, W = r.uniform(10.5, 14.5), r.uniform(8.2, 10.4); log = i % 3 == 0; H1 = 2.75; H = H1 + (2.75 if i % 4 else 3.1); sp = SPECIAL.get(i, {}); L, W, H = sp.get('L', L), sp.get('W', W), sp.get('H', H); H1 = sp.get('H1', H1); p = math.radians(r.uniform(37, 47)); zr = H + W/2*math.tan(p) + .2; ov, og = r.uniform(.95, 1.35), r.uniform(.9, 1.4)
    wood = ('timber_dark', 'timber_warm', 'timber_dark', 'timber_grey', 'timber_warm')[i % 5]; shut = ('shutter_green', 'shutter_red', None, 'shutter_blue', 'shutter_green', 'shutter_red')[i % 6]; b = MB(('house', i)); M = walls(b, L, W, H1, H, zr, p, r, wood, log, 'plaster' if i % 7 else wood)
    ch = [(r.uniform(-L*.30, L*.30), r.choice([-1, 1])*r.uniform(.9, 2.0))] + ([(-L*.34, 1.2)] if i % 4 == 1 else []); slid = (0, 0, .38, 0, .22, 0, 0, .55, 0, .3, 0, .3, 0, 0, .25)[i]
    if sp.get('barn'): ch = []
    holes = [(x, s, .72) for x, s in ch]
    door_at = (0, 0, 0)
    for k, (m, l) in enumerate(M):
        if sp.get('barn'):
            if k == 1:
                for q in range(8): b.box((-1.3+q*.325, -.13, 0), (-1.3+q*.325+.31, -.05, min(2.6, H-.3)), 'timber_grey', 0, m)
                for z in (.5, min(2.0, H-.7)): b.box((-1.3, -.17, z), (1.3, -.12, z+.14), 'timber_dark', 0, m)
            continue
        n = max(int((l-1.6)/2.55), 2); X = (np.arange(n)-(n-1)/2)*(l-1.4)/n
        for fl, z in enumerate((.95, H1+.80) + ((H1+3.55,) if H-H1 > 5 else ())):
            door = k == (i % 2)*2 and fl == 0
            for j, x in enumerate(X):
                if door and j == n//2: continue
                if r.random() < .10: continue
                window(b, m, x, z, r.choice([.95, 1.05, 1.15]), 1.25 if fl == 0 else 1.3, shut, 'paint_cream' if i % 3 != 1 else 'timber_dark', y=-.02 if fl == 0 else -.085)
            if door:
                x = X[n//2]; door_at = (m @ [x, -1.4, 0, 1])[:3]; b.box((x-.62, -.10, -.3), (x+.62, .02, 2.25), 'timber_dark', .02, m); b.box((x-.5, -.13, .05), (x+.5, -.05, 2.12), 'timber_warm', .015, m); b.quad(*[(m @ [x+a, -.135, q, 1])[:3] for a, q in ((-.22, 1.35), (.22, 1.35), (.22, 1.95), (-.22, 1.95))], 'win', 'unit', .3)
                b.box((x-.9, -1.5, -.6), (x+.9, 0, .04), 'limestone', .03, m); q = (m @ [x+.95, -.28, 2.15, 1])[:3]; b.cyl(q, q+[0, 0, .24], .075, 'lamp_glow', 8); b.cyl(q+[0, 0, .24], q+[0, 0, .36], .13, 'iron', 8, .02); b.box((x+.93, -.3, 2.42), (x+.97, 0, 2.46), 'iron', 0, m)
                slab(b, [(m @ [x+a, y, q, 1])[:3] for a, y, q in ((-1.1, -1.5, 2.55), (1.1, -1.5, 2.55), (1.1, 0, 3.0), (-1.1, 0, 3.0))], (0, 0, .08), wood); b.grid((m @ [x-1.15, -1.56, 2.63, 1])[:3], m[:3, 0]*2.3, (m[:3, 1]*1.5 + np.array([0, 0, .45])), 16, 10, 'snow_roof', lambda u, v: np.c_[0*u, 0*u, .34*np.sqrt(np.clip(1-(2*u-1)**6, 0, 1)*np.clip(1-(1-np.clip(v/.35, 0, 1))**2, 0, 1))])
        if k % 2:                                                                                   # attic windows in the gable, and a balcony on one side
            for x in ((-.85, .85) if zr-H > 3.6 else (0,)): window(b, m, x, H+.55, .85, 1.05, None, 'paint_cream', y=-.085)
            if k == 1 + 2*(i % 2) or i % 5 == 2: balcony(b, m, l*.86, H1+.02, r, wood, 1.2 if og > 1.1 else 1.0)
            if H-H1 > 5: balcony(b, m, l*.86, H1+2.77, r, wood, 1.0)
        elif k == 2-(i % 2)*2 and i % 3 != 2:                                                       # firewood under the eaves
            for zz in range(8):
                for x in np.arange(-l*.36, l*.02, .19): q = (m @ [x + (zz % 2)*.095, -.08, .10+zz*.165, 1])[:3]; b.cyl(q, q - m[:3, 1]*.42, .085, 'timber_warm' if r.random() < .7 else 'timber_grey', 6, None, True, None, False)
    tops = [chimney(b, x, s, zr, p, r, 'plaster' if i % 3 else 'brick_brown', r.uniform(.9, 1.5)) for x, s in ch]
    A = roof(b, L, W, zr, p, ov, og, r, r.uniform(.42, .68)*(.75 if sp.get('barn') else 1), slid, holes, ('snow', i), wood)
    return b.mesh(f'house_{i}'), tops, (L, W, ov), door_at


def chimney_tops():
    """world position of every chimney, in plot order"""
    out = []
    for x, y, z, yaw, d in V.plots():
        for t in design(d)[1]: out.append(tuple((T(x, y, z) @ R(yaw) @ [*t, 1])[:3]))
    return out


def build():
    c = collection('houses')
    for k, (x, y, z, yaw, d) in enumerate(V.plots()): place(design(d)[0], T(x, y, z) @ R(yaw), c, f'house_{k:02d}')
    print('[scene] HOUSES', len(V.plots()), 'DESIGNS', len({p[4] for p in V.plots()}), 'CHIMNEYS', len(chimney_tops()))
