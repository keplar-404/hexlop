"""BACKDROP: dark curtain-wall towers, STEP masonry tower and its neighbours, the far BACK block, buildings up the avenue,
the tan building left of MID, and (offscreen) cheap massing that only casts shadows and shows up in reflections.

    build()              everything, in collection 'backdrop'
    offscreen(coll)      massing outside the frame (west side, behind the camera, far east)

How it works: every wall is one unique mesh with real window holes cut in it (so brick UVs run on continuously), and each hole gets an
instanced window unit (reveal, sill, sashes, blind behind glass, sometimes an AC box). Units are queued in a Kit and flushed as
geometry-nodes instances. Wall frame: local x along the wall, z up, +y INTO the building (outside is -y); see SOUTH/EAST/WEST.
"""
import bpy
from lib.core import *

NAME = 'backdrop'
KIT_VARIANTS = 14
P_LIT = .022
SOUTH = lambda x0, x1, y: (T(x0, y), x1 - x0)                    # faces the camera (-Y)
EAST = lambda y0, y1, x: (T(x, y0) @ R(90), y1 - y0)             # faces +X
WEST = lambda y0, y1, x: (T(x, y1) @ R(-90), y1 - y0)            # faces -X
NORTH = lambda x0, x1, y: (T(x1, y) @ R(180), x1 - x0)


# ================================================================ instanced unit queue
class Kit:
    """key -> (list of variant meshes, queued matrices, queued variant index)."""
    def __init__(self):
        self.src, self.mats, self.which = {}, {}, {}

    def define(self, key, meshes):
        if key not in self.src:
            self.src[key] = meshes() if callable(meshes) else meshes
            self.mats[key], self.which[key] = [], []

    def add(self, key, M, which):
        self.mats[key].append(M); self.which[key].append(which)

    def flush(self, coll):
        for key, meshes in self.src.items():
            if self.mats[key]:
                instances('bd_' + key, meshes, np.array(self.mats[key]), coll, self.which[key])


# ================================================================ walls with holes
def wall(b, M, W, z0, z1, holes, mat_, rnd=None):
    """Planar wall W x (z0..z1) in frame M with rectangular holes [(x0,x1,z0,z1)]."""
    zs = np.unique(np.round([z0, z1] + [h[2] for h in holes] + [h[3] for h in holes], 4))
    zs = zs[(zs >= z0 - 1e-6) & (zs <= z1 + 1e-6)]
    V, n = [], 0
    for a, c in zip(zs[:-1], zs[1:]):
        m = (a + c) / 2
        cuts = sorted((h[0], h[1]) for h in holes if h[2] < m < h[3])
        x = 0.
        for h0, h1 in cuts + [(W, W)]:
            if h0 - x > 1e-4:
                V += [(x, 0, a), (h0, 0, a), (h0, 0, c), (x, 0, c)]; n += 1
            x = max(x, h1)
    if n:
        b.add(np.array(V, float) @ M[:3, :3].T + M[:3, 3], np.arange(4 * n).reshape(-1, 4), mat_, None, b.r.random() if rnd is None else rnd)


def band(b, M, W, z, h, d, mat_, wrap=True, bevel=.02, joint=0):
    """Projecting string course / ledge; joint > 0 splits it into stones of that length."""
    e = d if wrap else 0
    n = max(1, int(round((W + 2 * e) / joint))) if joint else 1
    xs = np.linspace(-e, W + e, n + 1)
    for a, c in zip(xs[:-1], xs[1:]):
        b.box((a + (.004 if joint else 0), -d, z), (c - (.004 if joint else 0), .05, z + h), mat_, bevel, M)


def cornice(b, M, W, z, mat_, d=.7, h=1.1, dent=.62, brackets=0.):
    """Classical stacked cornice, top at z."""
    for (f0, f1, k) in ((0, .22, .28), (.22, .46, .5), (.60, .82, .9), (.82, 1.0, 1.0)):
        band(b, M, W, z - h + f0 * h, (f1 - f0) * h - .006, d * k, mat_, bevel=.018)
    band(b, M, W, z - h + .46 * h, .14 * h, d * .5, mat_, bevel=0)
    for x in np.arange(dent / 2, W, dent):
        b.box((x - dent * .28, -d * .78, z - h + .47 * h), (x + dent * .28, -d * .45, z - h + .60 * h), mat_, 0, M, skip='Y')
    if brackets:
        for x in np.linspace(.35, W - .35, max(2, int(W / brackets) + 1)):
            b.box((x - .16, -d * .85, z - h + .05), (x + .16, -.02, z - h + .60 * h), mat_, .02, M)
            b.box((x - .12, -d * .5, z - h - .45), (x + .12, -.02, z - h + .05), mat_, .02, M)


def steps(W, pitch, margin, n=None):
    """Evenly spaced centres."""
    n = n or max(1, int(round((W - 2 * margin) / pitch)) + 1)
    return np.linspace(margin, W - margin, n) if n > 1 else np.array([W / 2])


def pairs(xs, gap):
    return np.sort(np.concatenate([np.asarray(xs) - gap / 2, np.asarray(xs) + gap / 2]))


# ================================================================ window units
def _pane(b, x0, x1, z0, z1, y, blind, r, tilt=.004, blind_mat='bd_blind', glass='glass_window'):
    """One glazed sash: the covered fraction shows a blind, the rest dark glass. Corners are out of plane by mm so reflections break up."""
    d = r.uniform(-tilt, tilt, 4); zc = z1 - blind * (z1 - z0)
    P = lambda x, z, k: (x, y + d[k], z)
    if blind < .98:
        b.quad(P(x0, z0, 0), P(x1, z0, 1), (x1, y, min(zc, z1)), (x0, y, min(zc, z1)), glass)
    if blind > .02:
        b.quad((x0, y, zc), (x1, y, zc), P(x1, z1, 2), P(x0, z1, 3), blind_mat)


def _sash(b, x0, x1, z0, z1, y, mat_, w=.05, t=.05):
    k = b.r.random()
    for lo, hi in (((x0, z0), (x1, z0 + w * 1.3)), ((x0, z1 - w), (x1, z1)), ((x0, z0 + w * 1.3), (x0 + w, z1 - w)), ((x1 - w, z0 + w * 1.3), (x1, z1 - w))):
        b.box((lo[0], y - t, lo[1]), (hi[0], y + .01, hi[1]), mat_, 0, None, k, skip='Y')


def window_unit(w, h, wall_mat, trim='limestone', sash='metal_dark', style='dh', depth=.20, lights=1, seed='w', ac=.0, muntin=False, sill=True, lintel=True, dark=False):
    """Variant list of a window that fills a w x h hole: origin = centre of the hole's bottom edge on the wall face."""
    def make():
        out = []
        for i in range(KIT_VARIANTS):
            b = MB(f'{seed}{w}{h}{i}'); r = rng(f'{seed}v{w}{h}{i}'); H = w / 2; k = b.r.random()
            # reveals (head, jambs, sill slope)
            for q in (((-H, 0, 0), (-H, depth, 0), (-H, depth, h), (-H, 0, h)), ((H, depth, 0), (H, 0, 0), (H, 0, h), (H, depth, h)),
                      ((-H, depth, h), (H, depth, h), (H, 0, h), (-H, 0, h)), ((-H, 0, 0), (H, 0, 0), (H, depth, .02), (-H, depth, .02))):
                b.quad(*q, wall_mat, None, k)
            if sill: b.box((-H - .09, -.075, -.13), (H + .09, depth, .012), trim, .014)
            if lintel == 'arch': _arch_head(b, w, h, wall_mat, trim)
            elif lintel: b.box((-H - .12, -.022, h), (H + .12, .05, h + .22), trim, .010)
            if i == 0: blind_mat, glass = 'bd_lit', 'bd_lit'
            else: blind_mat, glass = 'bd_blind_dark' if dark else 'bd_blind', 'glass_window'
            pw = w / lights; has_ac = r.random() < ac
            for j in range(lights):
                x0, x1 = -H + j * pw + .02, -H + (j + 1) * pw - .02
                mid = h * (.5 if style == 'dh' else .72); opened = r.choice([0, 0, 0, .12, .3]) * h if style == 'dh' else 0
                f = r.choice([0, 0, 0, .25, .5, .5, .8]) * r.uniform(.8, 1) * (.35 if dark else 1)
                _sash(b, x0, x1, mid - .03, h - .02, depth * .55, sash)
                _sash(b, x0, x1, .03 + opened, mid + .03 + (opened if opened < h * .2 else 0), depth * .85, sash)
                _pane(b, x0 + .045, x1 - .045, mid, h - .05, depth * .55, min(1, f * 2), r, .004, blind_mat, glass)
                _pane(b, x0 + .045, x1 - .045, .06 + opened, mid, depth * .85, max(0, f * 2 - 1), r, .004, blind_mat, glass)
                if opened: b.quad((x0, depth, .02), (x1, depth, .02), (x1, depth, .06 + opened), (x0, depth, .06 + opened), 'interior_dark')
                if muntin:
                    for m in (.333, .667):
                        xm = x0 + (x1 - x0) * m; b.box((xm - .012, depth * .5, mid), (xm + .012, depth * .56, h - .05), sash, 0, skip='Y')
                if lights > 1 and j: b.box((x0 - .06, .04, 0), (x0 + .02, depth, h), sash if sash != 'metal_dark' else 'metal_grey', .008)
                if has_ac and j == 0 and not opened:
                    cw = min(.66, (x1 - x0) - .06); cx = (x0 + x1) / 2; z = .05
                    b.box((cx - cw / 2, -.36, z), (cx + cw / 2, depth * .8, z + .42), r.choice(['metal_white', 'metal_galv_dirty', 'plastic_white']), .015)
                    b.box((cx - cw / 2 + .04, -.366, z + .05), (cx + cw / 2 - .04, -.352, z + .37), 'metal_louvre_dark')
                    for g in np.linspace(z + .08, z + .34, 6): b.box((cx - cw / 2 + .05, -.376, g - .006), (cx + cw / 2 - .05, -.364, g + .006), 'metal_grey')
                    b.beam((cx - .2, -.30, z), (cx - .2, -.02, z - .24), .025, .025, 'metal_dark'); b.beam((cx + .2, -.30, z), (cx + .2, -.02, z - .24), .025, .025, 'metal_dark')
            out.append(b.mesh(f'win_{seed}_{i}'))
        return out
    return make


def _arch_head(b, w, h, wall_mat, trim, seg=12):
    """Fill the hole's top corners so the opening reads as a round arch, plus a moulded archivolt and keystone."""
    r0 = w / 2; zc = h - r0; a = np.linspace(np.pi, 0, seg + 1); x, z = r0 * np.cos(a), zc + r0 * np.sin(a)
    k = b.r.random()
    for i in range(seg):
        b.quad((x[i], 0, z[i]), (x[i + 1], 0, z[i + 1]), (x[i + 1], 0, h), (x[i], 0, h), wall_mat, None, k)
        b.quad((x[i], .2, z[i]), (x[i + 1], .2, z[i + 1]), (x[i + 1], 0, z[i + 1]), (x[i], 0, z[i]), wall_mat, None, k)
    for i in range(seg):
        ro = r0 + .20; xo, zo = ro * np.cos(a), zc + ro * np.sin(a); y = -.07
        b.quad((x[i], y, z[i]), (x[i + 1], y, z[i + 1]), (xo[i + 1], y, zo[i + 1]), (xo[i], y, zo[i]), trim, None, .5)
        b.quad((xo[i], y, zo[i]), (xo[i + 1], y, zo[i + 1]), (xo[i + 1], .0, zo[i + 1]), (xo[i], .0, zo[i]), trim, None, .5)
        b.quad((x[i], 0, z[i]), (x[i + 1], 0, z[i + 1]), (x[i + 1], y, z[i + 1]), (x[i], y, z[i]), trim, None, .5)
    b.box((-.13, -.13, h - .10), (.13, 0, h + .30), trim, .015)
    for s in (-1, 1): b.box((s * (r0 + .10) - .13, -.10, zc - .14), (s * (r0 + .10) + .13, 0, zc), trim, .012)


def shop_unit(w, h, frame='metal_dark', seed='s', door=False):
    """Street shopfront bay: bulkhead, mullions, transom lights, lit display."""
    def make():
        out = []
        for i in range(8):
            b = MB(f'{seed}{w}{i}'); r = rng(f'{seed}s{w}{i}'); H = w / 2; d = .35; k = b.r.random()
            for q in (((-H, 0, 0), (-H, d, 0), (-H, d, h), (-H, 0, h)), ((H, d, 0), (H, 0, 0), (H, 0, h), (H, d, h)), ((-H, d, h), (H, d, h), (H, 0, h), (-H, 0, h))):
                b.quad(*q, 'metal_dark', None, k)
            zb, zt = .55, h - .7
            b.box((-H, .12, 0), (H, d, zb), frame, .012)
            b.box((-H, .12, zt), (H, d, zt + .09), frame, .008); b.box((-H, .12, h - .10), (H, d, h), frame)
            n = max(2, int(round(w / 1.25))); xs = np.linspace(-H, H, n + 1)
            for x in xs: b.box((x - .035, .10, zb), (x + .035, d, h), frame, .006)
            for j, (x0, x1) in enumerate(zip(xs[:-1], xs[1:])):
                g = 'bd_shop' if r.random() < .75 else 'glass_window'
                _pane(b, x0 + .035, x1 - .035, zb, zt, .2, 0, r, .003, 'bd_blind', g)
                _pane(b, x0 + .035, x1 - .035, zt + .09, h - .1, .2, 0, r, .003, 'bd_blind', r.choice(['glass_window', 'bd_lit', 'bd_blind']))
            j = r.integers(0, n); x0, x1 = xs[j], xs[j + 1]                       # door leaf, recessed look
            b.box((x0 + .04, .06, 0), (x1 - .04, .13, 2.25), frame, .01); b.quad((x0 + .14, .055, .25), (x1 - .14, .055, .25), (x1 - .14, .055, 2.12), (x0 + .14, .055, 2.12), 'glass_window')
            b.box((x0 + .16, .01, 1.0), (x0 + .19, .04, 1.4), 'metal_alu')
            out.append(b.mesh(f'shop_{seed}_{i}'))
        return out
    return make


def awning(b, M, x0, x1, z, d, mat_, drop=.95, rails=True):
    """Sloped canvas awning with valance and side cheeks; z = top at wall."""
    n = 10; P = []
    def fn(u, v): return np.c_[0 * u, 0 * u, -.05 * np.sin(u * np.pi * (x1 - x0) / 1.2) ** 2 * np.sin(v * np.pi)]
    m = MB('aw'); m.grid((x0, -d, z - drop), (x1 - x0, 0, 0), (0, d, drop), max(6, int((x1 - x0) / .3)), 5, mat_, fn)
    m.quad((x0, -d, z - drop - .28), (x1, -d, z - drop - .28), (x1, -d, z - drop), (x0, -d, z - drop), mat_)
    for x, s in ((x0, 1), (x1, -1)):
        tri = np.array([(x, -d, z - drop), (x, 0, z - drop), (x, 0, z)]); m.add(tri, [0, 1, 2] if s > 0 else [2, 1, 0], mat_)
    b.stamp(m, M)


# ================================================================ a whole facade
def facade(b, kit, M, W, z0, z1, wall_mat, rows, r, rnd=None, blank=.0):
    """rows: [(zsill, h, w, [x centres], kit key, p_lit_boost)] with the kit key already defined."""
    holes = []
    for zs, h, w, xs, key in rows:
        for x in xs:
            if r.random() < blank: continue
            holes.append((x - w / 2, x + w / 2, zs, zs + h))
            n = len(kit.src[key]); lit = n == KIT_VARIANTS                       # window variant 0 is the lit room: rare
            kit.add(key, M @ T(x, 0, zs), (0 if r.random() < P_LIT else r.integers(1, n)) if lit else r.integers(0, n))
    wall(b, M, W, z0, z1, holes, wall_mat, rnd)


def parapet_roof(b, x0, x1, y0, y1, z, mat_wall, coping='limestone', roof='roof_tar', h=1.05, t=.35, lead=True, skip=''):
    """Roof behind a parapet. z = top of the coping. skip: any of 'SENW' sides without parapet."""
    zf = z - h
    b.quad((x0, y0, zf), (x1, y0, zf), (x1, y1, zf), (x0, y1, zf), roof)
    for s, lo, hi in (('S', (x0, y0), (x1, y0 + t)), ('N', (x0, y1 - t), (x1, y1)), ('W', (x0, y0 + t), (x0 + t, y1 - t)), ('E', (x1 - t, y0 + t), (x1, y1 - t))):
        if s in skip: continue
        b.box((*lo, zf), (*hi, z - .1), mat_wall, 0, skip='zZ')
        L = max(hi[0] - lo[0], hi[1] - lo[1]); ax = 0 if hi[0] - lo[0] > hi[1] - lo[1] else 1; n = max(1, int(L / 1.4))
        for i in range(n):                                                     # jointed coping stones
            a, c = np.array([*lo, z - .1], float), np.array([*hi, z], float); u0, u1 = a[ax], c[ax]
            a[ax] = u0 + (u1 - u0) * i / n + .005; c[ax] = u0 + (u1 - u0) * (i + 1) / n - .005
            a[1 - ax] -= .05; c[1 - ax] += .05; c[2] += b.r.uniform(-.006, .006); b.box(a, c, coping, .015)
        if lead:                                                                # tarred upstand / flashing on the inside face
            m = {'S': ((x0 + t, y0 + t), (x1 - t, y0 + t + .03)), 'N': ((x0 + t, y1 - t - .03), (x1 - t, y1 - t)), 'W': ((x0 + t, y0 + t), (x0 + t + .03, y1 - t)), 'E': ((x1 - t - .03, y0 + t), (x1 - t, y1 - t))}[s]
            b.box((*m[0], zf), (*m[1], zf + .38), 'roof_tar' if roof != 'roof_tar' else 'metal_galv_dirty')


def tar_seams(b, x0, x1, y0, y1, z, r, mat_='roof_tar', pitch=1.0):
    """Lapped felt strips a few mm thick so a flat roof has visible rolls and patches."""
    for y in np.arange(y0, y1 - .2, pitch):
        x = x0
        while x < x1 - .3:
            L = min(r.uniform(4, 10), x1 - x); b.box((x, y, z - .02), (x + L - .02, min(y + pitch + .06, y1), z + .006 + r.uniform(0, .006)), mat_, 0, None, None, 'zxy'); x += L


# ================================================================ roof props through the shared kit
_MISSING = set()


def prop(coll, kind, M, seed=0, **kw):
    """kit_roof prop; a missing/broken kit must never stop the backdrop from building."""
    try:
        from assets import kit_roof as K
        return K.put(kind, coll, M, seed, **kw)
    except Exception as e:
        if kind not in _MISSING: _MISSING.add(kind); print(f'[backdrop] prop {kind}: {type(e).__name__}: {str(e)[:60]}')


CLUTTER = (('rtu', dict(w=2.2, d=4.6), 2.6, 5.2), ('condenser', {}, 1.3, 1.3), ('condenser', {}, 1.3, 1.3), ('vent_mushroom', {}, .9, .9), ('vent_goose', {}, .7, .7), ('turbine', {}, .8, .8), ('hatch', {}, 1.4, 1.6),
           ('exhaust_hood', {}, 1.7, 1.9), ('skylight_ridge', dict(w=2.2, d=4.5), 2.8, 5.0), ('vent_pipe', {}, .4, .4), ('ac_pad', {}, 2.6, 2.6), ('chiller_bank', dict(w=4.6, d=3.2), 5.2, 3.8), ('skylight_pyramid', {}, 2.4, 2.4))


def clutter(coll, b, x0, x1, y0, y1, z, seed, n=12, avoid=(), only=None):
    """Scatter roof props without overlap, then link a few with pipes lying on sleepers."""
    r = rng(seed); used = list(avoid); spots = []
    for i in range(n * 4):
        if len(spots) >= n: break
        kind, kw, w, d = CLUTTER[r.integers(0, len(CLUTTER))] if only is None else only[r.integers(0, len(only))]
        turn = r.random() < .5
        if turn: w, d = d, w
        if x1 - x0 < w + .4 or y1 - y0 < d + .4: continue
        x, y = r.uniform(x0 + w / 2, x1 - w / 2), r.uniform(y0 + d / 2, y1 - d / 2)
        if any(x - w / 2 < c + .3 and x + w / 2 > a - .3 and y - d / 2 < e + .3 and y + d / 2 > q - .3 for a, q, c, e in used): continue
        used.append((x - w / 2, y - d / 2, x + w / 2, y + d / 2)); spots.append((x, y))
        prop(coll, kind, T(x, y, z) @ R((90 if turn else 0) + r.uniform(-1.5, 1.5)), int(r.integers(0, 3)), **kw)
    for (xa, ya), (xb, yb) in zip(spots[:-1:2], spots[1::2]):
        k = r.uniform(.03, .07); b.tube([(xa, ya, z + .16), (xb, ya, z + .16), (xb, yb, z + .16)], k, r.choice(['metal_galv_dirty', 'metal_rust', 'metal_galv']), 8)
        for s in np.linspace(.15, .85, 4): b.cbox((xa + (xb - xa) * s, ya, z + .05), (.12, .35, .10), 'wood_plank')


def bulkhead(b, x0, x1, y0, y1, z, h, mat_, coping='metal_galv_dirty'):
    b.box((x0, y0, z), (x1, y1, z + h), mat_, 0, skip='z'); b.box((x0 - .12, y0 - .12, z + h), (x1 + .12, y1 + .12, z + h + .14), coping, .02)
    b.box((x0 + .5, y0 - .04, z), (x0 + 1.45, y0 + .02, z + 2.1), 'metal_dark', .01); b.box((x0 + .42, y0 - .06, z + 2.1), (x0 + 1.53, y0 + .02, z + 2.2), 'metal_grey', .01)
    b.box((x1 - 1.2, y0 - .03, z + h - 1.2), (x1 - .4, y0 + .01, z + h - .5), 'metal_louvre_dark')


# ================================================================ text
_FONT = None


def _font():
    """Heaviest grotesque already on this Mac, else Blender's built-in font."""
    global _FONT
    if _FONT is None:
        _FONT = False
        for p in ('/System/Library/Fonts/Supplemental/Arial Black.ttf', '/System/Library/Fonts/Supplemental/Impact.ttf'):
            try: _FONT = bpy.data.fonts.load(p, check_existing=True); break
            except Exception: pass
    return _FONT or None


def text(coll, s, M, size, mat_, extrude=.03, width=None, align='CENTER'):
    """Sign lettering: text lies in the local XZ plane facing -Y, centred on M's origin. width: squeeze/stretch to this many metres."""
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.extrude = extrude; cu.align_x = align; cu.align_y = 'CENTER'; cu.resolution_u = 3
    f = _font()
    if f: cu.font = f
    tmp = bpy.data.objects.new('txt', cu); me = bpy.data.meshes.new_from_object(tmp); bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    me.name = 'bd_txt_' + s[:12]; me.materials.clear(); me.materials.append(mat(mat_))
    me.attributes.new('rnd', 'FLOAT', 'FACE')
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    sx = 1.
    if width and len(me.vertices):
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); x = co[::3]; sx = width / max(x.max() - x.min(), .01)
    return place(me, np.asarray(M) @ R(90, 'x') @ S(sx, 1, 1), coll)


def sign_box(b, M, W, H, face, d=.35, frame='metal_dark', stand=None):
    """Box sign: origin = centre of its front face. stand = distance back to the wall for brackets."""
    b.box((-W / 2, 0, -H / 2), (W / 2, d, H / 2), frame, .02, M)
    b.box((-W / 2 + .07, -.02, -H / 2 + .07), (W / 2 - .07, 0, H / 2 - .07), face, 0, M)
    if stand:
        for x in (-W * .35, W * .35):
            for z in (-H * .35, H * .35): b.beam((M @ [x, d, z, 1])[:3], (M @ [x, d + stand, z, 1])[:3], .08, .08, frame)


def fire_escape(b, M, x, zs, w=3.0, d=1.05):
    """Iron balconies at floor levels zs joined by stairs, in front of wall frame M."""
    I = 'metal_black'; m = MB('fe')
    for i, z in enumerate(zs):
        for y in np.linspace(-d, -.05, 12): m.box((x, y, z - .02), (x + w, y + .035, z), I)
        for s in (x, x + w - .05): m.box((s, -d, z - .10), (s + .05, 0, z - .02), I)
        for k in (.5, 1.0):
            m.box((x, -d, z + k), (x + w, -d + .035, z + k + .035), I)
            for s in (x, x + w - .035): m.box((s, -d, z + k), (s + .035, 0, z + k + .035), I)
        for s in np.linspace(x, x + w - .02, 22): m.box((s, -d, z), (s + .018, -d + .018, z + 1), I)
        for s in (x + .2, x + w - .2): m.beam((s, -d + .1, z - .05), (s, 0, z - .85), .04, .04, I)
        if i + 1 < len(zs):
            z2 = zs[i + 1]; a, c = (x + .35, x + w - .55) if i % 2 else (x + w - .35, x + .55)
            for y in (-d + .12, -d + .62): m.beam((a, y, z), (c, y, z2), .03, .16, I)
            for t in np.linspace(.04, .96, 13): m.box((a + (c - a) * t - .09, -d + .12, z + (z2 - z) * t), (a + (c - a) * t + .09, -d + .62, z + (z2 - z) * t + .025), I)
            m.beam((a, -d + .12, z + .9), (c, -d + .12, z2 + .9), .03, .03, I)
    b.stamp(m, M, False)


# ================================================================ DARK1 / DARK2
def _cells_fin(bay, fl):
    """DARK1 cell: spandrel, transom, two panes with a thin middle mullion, one deep pale fin on its left edge. Origin = cell's lower left."""
    out = []
    for i in range(18):
        b = MB(f'd1{i}'); r = rng(f'd1v{i}'); lit = i >= 16; zs = .92; bl = r.choice([0, .0, .35, .6, .85, 1.])
        b.box((.06, .03, .03), (bay - .06, .10, zs - .05), 'metal_dark', .008)
        b.box((.06, .0, zs - .05), (bay - .06, .12, zs + .02), 'metal_grey', .006); b.box((.06, .02, fl - .03), (bay - .06, .12, fl + .03), 'metal_dark')
        b.box((.06, .02, 2.72), (bay - .06, .10, 2.77), 'metal_dark', .004)
        for x0, x1 in ((.06, bay / 2 - .02), (bay / 2 + .02, bay - .06)):
            f = np.clip(bl + r.uniform(-.12, .12), 0, 1); m1, m2 = ('bd_lit_cool',) * 2 if lit else ('bd_blind_dark', 'glass_curtain')
            _pane(b, x0, x1, zs + .02, 2.72, .07, np.clip((f * 2.6 - .8) / 1.8, 0, 1), r, .005, m1, m2); _pane(b, x0, x1, 2.77, fl - .03, .07, 1 if f > .3 else 0, r, .004, m1, m2)
        b.box((bay / 2 - .022, -.03, 0), (bay / 2 + .022, .1, fl), 'metal_grey', 0, skip='Y')
        b.box((-.065, -.27, .012), (.065, -.21, fl - .012), 'bd_fin', .012); b.box((-.03, -.21, 0), (.03, .1, fl), 'metal_grey', 0, skip='yY')
        out.append(b.mesh(f'd1_{i}'))
    return out


def _cells_band(bay, fl, lit_at):
    """DARK2 cell: a spandrel between two projecting pale rails, tall vision glass, thin vertical mullion."""
    out = []
    for i in range(20):
        b = MB(f'd2{i}'); r = rng(f'd2v{i}'); lit = i >= lit_at; bl = r.choice([0, .0, .2, .45, .7])
        for z in (0, .74): b.box((0, -.17, z), (bay, .08, z + .085), 'bd_fin', .010)
        b.box((.05, .02, .10), (bay - .05, .10, .73), 'metal_dark', .008)
        for z in np.linspace(.2, .64, 5): b.box((.08, -.005, z - .012), (bay - .08, .03, z + .012), 'metal_grey')
        m1, m2 = ('bd_lit_cool',) * 2 if lit else ('bd_blind_dark', 'glass_curtain'); x0, x1, zt = .035, bay - .035, 3.35
        f = np.clip(bl + r.uniform(-.1, .1), 0, 1) if bl else 0
        _pane(b, x0, x1, .84, zt, .06, f, r, .006, m1, m2); _pane(b, x0, x1, zt + .05, fl, .06, 1 if f > .05 else 0, r, .005, m1, m2)
        b.box((x0, .0, zt), (x1, .08, zt + .05), 'metal_grey')
        b.box((-.032, -.13, .0), (.032, .08, fl), 'bd_fin', .008)
        out.append(b.mesh(f'd2_{i}'))
    return out


def curtain(kit, key, M, W, z0, floors, fl, bays, r, nplain, p_lit=.012, lit_floors=(), p_floor=.2):
    bay = W / bays; n = len(kit.src[key])
    for k in range(floors):
        mood = r.integers(0, nplain, 4)                                        # tenants pull their blinds alike: short runs of the same variant
        for i in range(bays):
            w = r.integers(nplain, n) if (r.random() < p_lit or (k in lit_floors and r.random() < p_floor)) else (mood[r.integers(0, 4)] if r.random() < .55 else r.integers(0, nplain))
            kit.add(key, M @ T(i * bay, 0, z0 + k * fl), w)


def shadow_card(name, coll, boxes):
    """Seen by shadow rays only: keeps the plate's shade where the real caster would also shade something that is sunlit in the plate."""
    b = MB(name)
    for lo, hi in boxes: b.box(lo, hi, 'metal_black')
    o = b.obj(name, coll); o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_volume_scatter = False; return o


DK = 1.1625     # both towers stand on the plane y=16, flush behind TRIPLE; cells were drawn for y=-13, so they grow by the ratio of camera distances and keep their size on screen


def dark_towers(coll, kit):
    """Front plane from the plate: DARK1's south-west edge meets TRIPLE's east parapet at (47, 16, 66.5), its sunlit west face runs back beside the sister building."""
    b = MB('dark'); r = rng('dark'); yf, yb, zt = 16., 60., 172.
    # ---- DARK1: fins every 1.45 m
    x0, x1 = 47.3, 79.0; fl = 3.55 * DK; cw = .72; z0 = -3.0; nf = 42
    bays = 21; W = x1 - x0 - 2 * cw; bay = W / bays; cell = bay / DK; kit.define('d1', lambda: _cells_fin(cell, 3.55))
    curtain(kit, 'd1', T(x0 + cw, yf, z0) @ S(DK), W / DK, 0, nf, 3.55, bays, r, 16, .012)
    Wy = yb - yf - 2 * cw; by = int(round(Wy / bay)); fit = S(Wy / by / bay, 1, 1)
    for k in range(nf):
        for i in range(by): kit.add('d1', T(x0, yb - cw, z0) @ R(-90) @ T(i * Wy / by, 0, k * fl) @ fit @ S(DK), r.integers(0, 16))
    for (px, py) in ((x0, yf), (x1 - cw, yf), (x0, yb - cw)):                  # corner piers, panelled per floor
        for k in range(nf): b.box((px, py - .31 if py == yf else py, z0 + k * fl + .012), (px + cw, py + cw, z0 + (k + 1) * fl - .012), 'bd_fin', .02)
    b.box((x0 + .12, yf + .14, 0), (x1, yb - .1, zt - 2), 'interior_dark', 0, skip='z')
    # ---- recess between the towers
    xr = 79.8; b.box((x1, yf + 1.05, 0), (xr, yb, zt), 'metal_dark', 0, skip='z')
    for z in np.arange(2, 168, fl): b.box((x1, yf + .95, z), (xr, yf + 1.07, z + .14), 'metal_grey')
    b.tube([((x1 + xr) / 2, yf + .7, 3), ((x1 + xr) / 2, yf + .7, 168)], .10, 'metal_galv_dirty', 8)
    # ---- DARK2: pale double rails each 5.05 m, dying into the west wall of the masonry tower
    x0, x1 = xr, 116.1; fl = 4.345 * DK; z0 = -1.88; cw = .64; nf = 34; bays = 24; W = x1 - x0 - 2 * cw; cell2 = W / bays / DK
    kit.define('d2', lambda: _cells_band(cell2, 4.345, 16)); curtain(kit, 'd2', T(x0 + cw, yf, z0) @ S(DK), W / DK, 0, nf, 4.345, bays, r, 16, .006, (7, 9))
    for px in (x0, x1 - cw):
        for k in range(nf): b.box((px, yf - .23, z0 + k * fl + .012), (px + cw, yf + cw, z0 + (k + 1) * fl - .012), 'bd_fin', .02)
    b.box((x0, yf + .12, 0), (x1 - .02, yb, zt - 4), 'interior_dark', 0, skip='z')
    b.obj('bd_dark', coll)


# ================================================================ STEP and its neighbours
def step_tower(coll, kit):
    b = MB('step'); r = rng('step'); W_, TR = 'limestone', 'limestone'
    kit.define('st_arch', window_unit(.82, 1.95, W_, TR, 'metal_dark', 'dh', .26, 1, 'starch', .0, lintel='arch'))
    kit.define('st', window_unit(.82, 1.75, W_, TR, 'metal_dark', 'dh', .24, 1, 'st', .12))
    X1 = 126.
    singles = lambda x0, off, n, p=1.6: [off - x0 + p * i for i in range(n)]
    triples = lambda x0, n=6: [92.7 - x0] + [95.2 - x0 + 5.6 * g + 1.55 * k for g in range(n) for k in range(3)]
    ywin = lambda W, p=2.6: steps(W, p, 1.5)
    # tier 1 (top): z 70.4..79.9, y -25.5
    x0, yf, yb = 91.0, -25.5, -15.2
    for M, W, xs in ((*SOUTH(x0, X1, yf), singles(x0, 92.5, 21)), (*WEST(yf, yb, x0), ywin(yb - yf))):
        facade(b, kit, M, W, 69.5, 78.85, W_, [(75.95, 1.95, .82, xs, 'st_arch'), (71.35, 1.75, .82, xs, 'st')], r)
        band(b, M, W, 74.25, .34, .22, TR, joint=1.6); band(b, M, W, 73.95, .22, .10, TR, joint=1.6); cornice(b, M, W, 79.75, TR, .62, .95, .5)
        for x in (xs[:-1] + np.diff(xs) / 2 if not isinstance(xs, list) else [x + .8 for x in xs[:-1]]): b.box((x - .16, -.07, 75.2), (x + .16, 0, 78.75), TR, .012, M)
    parapet_roof(b, x0, X1, yf, yb, 80.1, W_, TR, 'roof_silver', .9, .4)
    # zinc vaults: long gabled roofs running back from the front parapet
    for i, vx in enumerate((100.3, 106.9, 113.5, 120.1)):
        _vault(b, vx - 2.85, vx + 2.85, yf + .75, yb - .9, 79.2, 2.3, 'bd_zinc')
    K_avoid = [(97.0, -30, 130, 0)]
    clutter(coll, b, x0 + .7, 97.1, yf + .8, yb - .8, 79.25, 'stepclut', 12, K_avoid, (('condenser', {}, 1.2, 1.2), ('vent_mushroom', {}, .9, .9), ('fan', dict(r=.55), 1.3, 1.3), ('vent_goose', {}, .6, .6), ('exhaust_hood', {}, 1.5, 1.7)))
    # tier 2: terrace z 70
    y2 = -29.0; x2 = 90.6
    for M, W, xs in ((*SOUTH(x2, X1, y2), triples(x2)), (*WEST(y2, -6., x2), ywin(23))):
        facade(b, kit, M, W, 66.2, 70.0, W_, [(67.75, 1.75, .82, xs, 'st')], r); band(b, M, W, 69.75, .30, .24, TR, joint=1.5)
    b.quad((x2, y2, 69.95), (X1, y2, 69.95), (X1, -6, 69.95), (x2, -6, 69.95), 'bd_zinc')
    _seams(b, x2 + .2, X1, y2 + .1, yf, 69.95, .6)
    parapet = lambda y, x, z: [b.box((x + .02, y + .02, z), (X1, y + .22, z + .32), TR, .02), b.box((x + .02, y + .22, z), (x + .22, -6, z + .32), TR, .02)]
    parapet(y2, x2, 69.98)
    # tier 3: the shaft
    y3 = -31.2; x3 = 90.0; zr = [66.0 - .95 - 3.42 * i for i in range(19)]
    for M, W, xs in ((*SOUTH(x3, X1, y3), triples(x3)), (*WEST(y3, -6., x3), ywin(25.2))):
        facade(b, kit, M, W, 0, 67.4, W_, [(z, 1.75, .82, xs, 'st') for z in zr if z > 1], r, blank=.02)
        band(b, M, W, 67.1, .36, .34, TR, joint=1.5); band(b, M, W, 66.82, .22, .18, TR, joint=1.5)
        for z in (zr[4] + 2.6, zr[9] + 2.6, zr[14] + 2.6): band(b, M, W, z, .26, .16, TR, joint=1.6)
        b.tube([(M @ [W * .985, -.12, 4, 1])[:3], (M @ [W * .985, -.12, 66.7, 1])[:3]], .065, 'bd_copper', 8)
    b.quad((x3, y3, 67.4), (X1, y3, 67.4), (X1, -6, 67.4), (x3, -6, 67.4), 'bd_zinc'); _seams(b, x3 + .2, X1, y3 + .1, y2, 67.4, .6)
    b.quad((X1, y3, 0), (X1, -6, 0), (X1, -6, 79), (X1, y3, 79), W_)
    b.obj('bd_step', coll)
    masonry_tower(coll, kit)


def _seams(b, x0, x1, y0, y1, z, p, m='bd_zinc'):
    for x in np.arange(x0, x1, p): b.box((x - .012, y0, z), (x + .012, y1, z + .045), m)


def _vault(b, x0, x1, y0, y1, z, h, m):
    """Gabled standing-seam zinc roof on a low upstand, with ridge roll, end louvre and gutters."""
    xm = (x0 + x1) / 2; u = .55
    b.box((x0, y0, z - .1), (x1, y1, z + u), 'metal_galv_dirty', 0, skip='zZ')
    for y, s in ((y0, 1), (y1, -1)):
        tri = [(x0, y, z + u), (x1, y, z + u), (xm, y, z + u + h)]; b.add(tri, [0, 1, 2] if s > 0 else [2, 1, 0], m)
    o = .14; k = o * h / (xm - x0)
    for i, yy in enumerate(np.arange(y0, y1 - .01, .62)):
        y2 = min(yy + .62, y1)
        b.quad((xm, yy, z + u + h), (xm, y2, z + u + h), (x0 - o, y2, z + u - k), (x0 - o, yy, z + u - k), m); b.quad((xm, y2, z + u + h), (xm, yy, z + u + h), (x1 + o, yy, z + u - k), (x1 + o, y2, z + u - k), m)
        for xe in (x0 - o, x1 + o): b.beam((xm, yy, z + u + h + .015), (xe, yy, z + u - k + .015), .03, .05, m)
    b.tube([(xm, y0 - .05, z + u + h + .03), (xm, y1 + .05, z + u + h + .03)], .07, m, 8)
    for xe in (x0 - o - .05, x1 + o + .05): b.tube([(xe, y0, z + u - k - .03), (xe, y1, z + u - k - .03)], .07, 'metal_galv', 8)
    for q in np.linspace(z + u + .2, z + u + h * .55, 6): b.box((xm - .5, y0 - .03, q), (xm + .5, y0 + .01, q + .05), 'metal_louvre_dark')


def masonry_tower(coll, kit):
    """Plain tall masonry block behind STEP, square paired windows every 3.5 m."""
    b = MB('mas'); r = rng('mas'); m = 'concrete_clean'
    kit.define('mas', window_unit(1.95 * 1.149, 1.85 * 1.149, m, 'limestone', 'metal_grey', 'dh', .34, 2, 'mas', .10, lintel=False))
    q = 1.149; x0, x1, y = 116.2, 150.8, 14.5; fl = 3.15 * q; M, W = SOUTH(x0, x1, y); z0 = .73; pitch = 3.52 * q      # q: grown with its distance, see DK
    facade(b, kit, M, W, 0, 150, m, [(z0 + k * fl, 1.85 * q, 1.95 * q, 1.75 * q + pitch * np.arange(8), 'mas') for k in range(1, 41)], r)
    for k in range(1, 41): b.box((0, -.006, z0 + k * fl - .63), (W, .0, z0 + k * fl - .61), 'interior_dark', 0, M)       # pour joints
    for x in 3.51 * q + pitch * np.arange(8): b.box((x - .25, -.12, 0), (x + .25, 0, 150), m, .02, M)
    M2, W2 = WEST(y, 44, x0); wall(b, M2, W2, 0, 150, [], m); b.obj('bd_masonry', coll)


def low_finned(coll, kit):
    """Dark six-storey-higher neighbour between R2 and STEP: roof 60 m, pale fins down its face, lattice mast and plant on the roof."""
    b = MB('low'); r = rng('low'); x0, x1, y0, y1, z = 77.3, 86.3, -37.4, -14.2, 58.8
    b.box((x0 + .1, y0 + .12, 0), (x1 - .12, y1, z - 1.2), 'interior_dark', 0, skip='zZ')
    fl = 3.55; M, W = SOUTH(x0, x1, y0); n = 6; bay = (W - .8) / n; kit.define('lowc', lambda: _cells_fin(bay, fl))
    curtain(kit, 'lowc', M @ T(.4), W - .8, z - 1.4 - 12 * fl, 12, fl, n, r, 16, .03)
    ME, WE = EAST(y0, y1, x1); ne = int((WE - .8) / bay); curtain(kit, 'lowc', ME @ T(.4) @ S((WE - .8) / (ne * bay), 1, 1), ne * bay, z - 1.4 - 12 * fl, 12, fl, ne, r, 16, .03)
    for (px, py) in ((x0, y0), (x1 - .4, y0), (x1 - .4, y1 - .4)): b.box((px, py - .2, 0), (px + .4, py + .4, z - 1.4), 'bd_fin', .02)
    b.box((x0, y0 - .3, z - 1.4), (x1 + .3, y0 + .1, z - .1), 'metal_dark', .02); b.box((x1 - .1, y0 + .1, z - 1.4), (x1 + .3, y1, z - .1), 'metal_dark', .02)
    parapet_roof(b, x0, x1 + .3, y0 - .3, y1, z, 'stucco_grey', 'metal_alu', 'roof_membrane_grey', 1.0, .3); zf = z - 1.
    tar_seams(b, x0 + .6, x1 - .4, y0 + .3, y1 - .6, zf, r, 'roof_membrane_grey', 1.8)
    b.box((78.5, -22, zf), (85.2, -15.5, zf + 2.6), 'metal_louvre_dark', .03); b.box((78.3, -22.2, zf + 2.6), (85.4, -15.3, zf + 2.8), 'metal_galv_dirty', .03)
    for x in np.arange(78.8, 85.1, .65): b.box((x, -22.10, zf + .1), (x + .07, -22.0, zf + 2.55), 'metal_galv_dirty')
    for x in np.arange(78.4, 85.3, 1.2): b.box((x, -22.2, zf + 2.8), (x + .05, -15.3, zf + 2.86), 'metal_grey')
    for i, (x, y) in enumerate(((79.5, -20.4), (81.0, -17.6), (82.8, -20.2), (84.4, -18.0))): prop(coll, ('vent_mushroom', 'exhaust_hood', 'fan', 'turbine')[i], T(x, y, zf + 2.8), i, **({'r': .7} if i == 2 else {}))
    b.tube([(79, -16.2, zf + 2.95), (84.9, -16.2, zf + 2.95), (84.9, -22.4, zf + 2.95), (84.9, -22.4, zf + .1)], .09, 'metal_galv', 10)
    prop(coll, 'cooling_tower', T(82.2, -32.5, zf), 1, w=5.5, d=3.4, h=2.8, nx=2, ny=1)
    prop(coll, 'lattice_mast', T(81.5, -25.5, zf), 1, h=11, w=.9, panels=5, drums=3); prop(coll, 'whips', T(84, -20, zf), 0)
    clutter(coll, b, x0 + 1, x1 - 1, y0 + 1, -15, zf, 'lowclut', 12, [(78, -23, 86, -15), (79, -35, 85.5, -30), (80, -27.5, 83, -24)])
    b.obj('bd_low', coll)
    shadow_card('bd_low_shade', coll, [((76.95, -38, 59.5), (77.05, -14.5, 70))])                     # this roof sits in shade in the plate


def right_edge(coll, kit):
    """RB: brown block whose west face shows its square windows and AC boxes. OR: sunlit orange brick stepped loft at the frame edge."""
    b = MB('re'); r = rng('re'); m = 'brick_brown'
    kit.define('rb', window_unit(1.65, 1.85, m, 'limestone', 'metal_dark', 'dh', .24, 2, 'rb', .38))
    x0, x1, y0, y1, z = 98.2, 124., -59.5, -39.6, 76.0; fl = 3.75
    for M, W in (WEST(y0, y1, x0), SOUTH(x0, x1, y0)):
        xs = 3.5 + 4.15 * np.arange(int((W - 5) / 4.15) + 1) if W < 21 else steps(W, 4.15, 2.6)
        facade(b, kit, M, W, 0, z - .1, m, [(71.9 - .95 - fl * k, 1.85, 1.65, xs, 'rb') for k in range(19) if 71.9 - fl * k > 3], r)
        for zz in (z - 1.5, 71.9 - .95 - fl * 5 - .5): band(b, M, W, zz, .28, .14, 'limestone', joint=1.6)
    M, W = NORTH(x0, x1, y1); wall(b, M, W, 0, z - .1, [], m)
    parapet_roof(b, x0, x1, y0, y1, z, m, 'limestone', 'roof_tar', 1.1, .35); zf = z - 1.1; tar_seams(b, x0 + .4, x1 - .4, y0 + .4, y1 - .4, zf, r)
    bulkhead(b, 103.2, 107.4, -48.5, -43, zf, 3.3, 'stucco_grey'); bulkhead(b, 109, 117, -52, -44, zf, 4.6, 'stucco_grey')
    clutter(coll, b, x0 + .8, x1 - 1, y0 + .8, y1 - .8, zf, 'rbclut', 12, [(102.8, -49.5, 107.8, -42.5), (108.6, -53, 117.4, -43.5)])
    # ---- orange loft: two wings with a light court, a taller tower behind
    m = 'brick_tan'; kit.define('or', window_unit(1.55, 1.95, m, 'limestone', 'metal_dark', 'dh', .26, 1, 'or', .30))
    X1 = 112.; Z = 85.3; fl = 3.65; top = Z - 3.75
    for (ya, yb, x, zt) in ((-85.8, -80.2, 83.0, Z), (-102.8, -88.4, 83.0, Z), (-88.4, -85.8, 86.0, Z), (-96.0, -81.0, 85.2, 92.6)):
        M, W = WEST(ya, yb, x); n = max(1, int(W / 2.75)); xs = (np.arange(n) + .5) * W / n; zb = 0 if zt == Z else Z - 2
        rows = [(zt - 3.9 - fl * k, 1.95, 1.55, xs, 'or') for k in range(22) if zt - 3.9 - fl * k > zb + (1. if zb else 2.)] if W > 3 else []
        facade(b, kit, M, W, zb, zt - .1, m, rows, r)
        band(b, M, W, zt - 1.0, .22, .10, 'limestone', joint=1.4); band(b, M, W, zt - 3.9 - fl * 3 - .55, .24, .10, 'limestone', joint=1.4)
        MS, WS = SOUTH(x, X1, ya); wall(b, MS, WS, zb, zt - .1, [], m); MN, WN = NORTH(x, X1, yb); wall(b, MN, WN, zb, zt - .1, [], m)
        if W > 3:
            parapet_roof(b, x, X1, ya, yb, zt, m, 'metal_galv_dirty', 'roof_tar', .95, .35)
            b.tube([(x - .1, yb - .4, 4), (x - .1, yb - .4, zt - 1.2)], .07, 'metal_rust_dark', 8)
    b.quad((86.0, -88.4, Z - 1), (X1, -88.4, Z - 1), (X1, -85.8, Z - 1), (86.0, -85.8, Z - 1), 'roof_tar')
    prop(coll, 'condenser', T(84.3, -98.2, Z - .95), 1); prop(coll, 'vent_mushroom', T(84.4, -100.2, Z - .95), 1); prop(coll, 'vent_goose', T(84.2, -83.4, Z - .95), 2)
    prop(coll, 'tank_wood', T(95, -90, 91.5), 2, r=2.0, h=3.8, leg=3.0); clutter(coll, b, 86, 111, -95, -82, 91.65, 'orclut2', 12, [(92, -93, 98, -87)])
    # ---- what lies down in the gap between R2/P2 and these blocks: low dark roofs
    for i, (xa, xb, ya, yb, zt) in enumerate(((63.2, 82.7, -100, -71.5, 24.), (63.2, 84.5, -69, -42, 31.), (73.5, 112, -175, -103, 62.), (87.5, 97.4, -70, -40, 14.))):
        M, W = WEST(ya, yb, xa); xs = steps(W, 3.4, 2.); facade(b, kit, M, W, 0, zt - .1, 'brick_brown', [(zt - 4 - 3.75 * k, 1.85, 1.65, xs, 'rb') for k in range(16) if zt - 4 - 3.75 * k > 2], r)
        b.box((xa, ya, 0), (xb, yb, zt - .1), 'brick_brown', 0, skip='zZx'); parapet_roof(b, xa, xb, ya, yb, zt, 'brick_brown', 'limestone', ('roof_tar', 'roof_silver', 'roof_gravel', 'roof_tar')[i], 1.)
        clutter(coll, b, xa + 1, xb - 1, ya + 1, yb - 1, zt - 1, f'gap{i}', 10)
    b.obj('bd_right', coll)


# ================================================================ BACK block (far side of cross street B)
def cream_iron(b, kit, r):
    """Cream cast-iron loft: round-arch tall windows over balconied ledges, small attic lights between."""
    m = 'stucco_cream'; x0, x1, y, z = -97.6, -78.4, 105., 40.6; M, W = SOUTH(x0, x1, y); n = 6; xs = (np.arange(n) + .5) * W / n
    kit.define('ci_arch', window_unit(1.5, 3.3, m, m, 'metal_dark', 'dh', .42, 1, 'ciarch', 0, muntin=True, lintel='arch'))
    kit.define('ci_wide', window_unit(2.15, 1.9, m, m, 'metal_dark', 'dh', .42, 2, 'ciwide', .1)); kit.define('ci_small', window_unit(.9, 1.35, m, m, 'metal_dark', 'dh', .36, 1, 'cismall', 0))
    kit.define('ci_shop', shop_unit(2.5, 2.7, 'metal_dark', 'cishop'))
    rows = []
    for zb in (1.0, 14.2, 27.4):
        if zb > 2: rows += [(zb - .1, 1.9, 2.15, xs, 'ci_wide')]
        rows += [(zb + 3.3, 1.35, .9, xs, 'ci_small'), (zb + 7.2, 3.3, 1.5, xs, 'ci_arch')]
    rows = [q for q in rows if q[0] + q[1] < z - 1.5] + [(.15, 2.7, 2.5, xs, 'ci_shop')]
    facade(b, kit, M, W, 0, z - .1, m, rows, r)
    for zb in (1.0, 14.2, 27.4):
        for dz, d, h in ((6.55, .75, .32), (6.30, .5, .22), (2.45, .28, .24), (11.2, .34, .30)):
            if zb + dz < z - 2: band(b, M, W, zb + dz, h, d, m, bevel=.03)
        if zb + 6.9 < z - 3:
            for x in xs:                                                         # little iron balconies on the ledges
                for s in np.linspace(x - 1.2, x + 1.2, 15): b.box((s - .012, -.70, zb + 6.87), (s + .012, -.676, zb + 7.65), 'metal_black', 0, M)
                b.box((x - 1.22, -.72, zb + 7.62), (x + 1.22, -.66, zb + 7.68), 'metal_black', 0, M)
                for s in (x - 1.22, x + 1.19): b.box((s, -.70, zb + 7.62), (s + .03, 0, zb + 7.67), 'metal_black', 0, M)
    for x in np.linspace(0, W, n + 1):                                           # engaged columns
        x = np.clip(x, .22, W - .22)
        for za, zc in ((.1, 3.3), (8.0, 12.1), (15.4, 20.4), (21.2, 25.3), (28.6, 33.6), (34.4, 38.6)):
            p = (M @ [x, -.06, za, 1])[:3]; q = (M @ [x, -.06, zc, 1])[:3]; b.cyl(p, q, .2, m, 14, .17)
            b.box((x - .27, -.33, zc), (x + .27, 0, zc + .18), m, .02, M); b.box((x - .26, -.32, za - .22), (x + .26, 0, za), m, .02, M)
    cornice(b, M, W, z, m, 1.1, 1.5, .5, 1.6)
    M2, W2 = EAST(y, 139, x1); wall(b, M2, W2, 0, z - .1, [], 'brick_brown'); parapet_roof(b, x0, x1, y, 139, z + .2, 'brick_brown', 'limestone', 'roof_silver', 1.1)


def brown_loft(b, kit, r, x0, x1, y0, y1, z, rows_z, centres, key, m, bands=True, east=False, corn=True, west=False):
    """Brown brick loft: paired windows, a light string course on every floor, corbelled cornice."""
    M, W = SOUTH(x0, x1, y0); xs = pairs(np.asarray(centres) - x0, 1.45)
    facade(b, kit, M, W, 0, z - .1, m, [(q, 1.85, .85, xs, key) for q in rows_z], r, blank=.03)
    if bands:
        for q in rows_z: band(b, M, W, q + 2.72, .20, .13, 'terracotta' if m == 'brick_brown' else 'limestone', joint=1.5); band(b, M, W, q + 2.60, .12, .07, m, bevel=0)
    for c in (0, W): b.box((c - .35 if c else 0, -.10, 0), (c if c else .35, 0, z - 1.6), m, .015, M)
    if corn: cornice(b, M, W, z, 'terracotta', .75, 1.35, .48, 1.9)
    for side, on in ((EAST, east), (WEST, west)):
        Ms, Ws = side(y0, y1, x1 if side is EAST else x0)
        ys = steps(Ws, 3.6, 3.) if on else []
        facade(b, kit, Ms, Ws, 0, z - .1, m, [(q, 1.85, .85, ys, key) for q in rows_z] if on else [], r, blank=.25)
        if on: cornice(b, Ms, Ws, z, 'terracotta', .6, 1.2, .48)
    return M, W


def back_block(coll, kit):
    b = MB('back'); r = rng('back')
    kit.define('lf', window_unit(.85, 1.85, 'brick_brown', 'terracotta', 'metal_dark', 'dh', .22, 1, 'lf', .10))
    for key, m in (('lf1', 'brick_brown'), ('lf2', 'bd_brick_mid'), ('lf3', 'bd_brick_pale')): kit.define(key, window_unit(.85, 1.85, m, 'limestone', 'metal_dark', 'dh', .24, 1, key, .10, dark=True))
    kit.define('sg', window_unit(.8, 1.6, 'stucco_grey', 'stucco_grey', 'metal_dark', 'dh', .2, 1, 'sg', .08)); kit.define('sgw', window_unit(2.9, 2.2, 'stucco_grey', 'stucco_grey', 'metal_dark', 'fx', .28, 4, 'sgw', 0, muntin=True, lintel=False))
    kit.define('sh3', shop_unit(3.9, 3.2, 'metal_dark', 'sh3')); kit.define('sh3w', shop_unit(4.1, 2.9, 'metal_white', 'sh3w'))
    bc = MB('backcream'); cream_iron(bc, kit, r)
    b.box((-78.4, 113, 0), (-77.1, 139, 33), 'brick_brown', 0, skip='z')                                                 # dark slot between buildings
    for z in (6, 12, 18, 24): b.box((-78.3, 112.4, z), (-77.2, 113, z + .9), 'metal_galv_dirty', .02)
    # ---- brown 1 (set back behind the grey shops)
    z4 = lambda z0, n, p=4.06: [z0 + p * i for i in range(n)]
    M1, W1 = brown_loft(b, kit, r, -77.1, -62.9, 109., 139., 40.0, z4(14.0, 6), [-75.1, -71.3, -67.6, -64.8], 'lf1', 'brick_brown')
    fire_escape(b, M1, 8.2, [13.6 + 4.06 * i for i in range(6)], 3.4)
    # ---- brown 2
    M2, W2 = brown_loft(b, kit, r, -62.9, -40.6, 105.8, 139., 36.4, z4(13.75, 5, 4.1), [-60.4, -56.8, -53.1, -49.4, -45.8, -42.6], 'lf2', 'bd_brick_mid')
    # ---- brown 3 on the avenue corner
    M3, W3 = brown_loft(b, kit, r, -39.7, -22.2, 105., 139., 33.2, z4(9.6, 5, 4.1), [-37.6, -34.3, -29.4, -25.6], 'lf3', 'bd_brick_pale', bands=False)
    # ---- brown 4: narrow taller corner building, nearly blank party wall towards us, windows on the avenue
    x4, z4t = -16.4, 47.; M4, W4 = SOUTH(-22.2, x4, 106.4)
    facade(b, kit, M4, W4, 0, z4t - .1, 'brick_brown', [(q, 1.85, .85, [4.6], 'lf') for q in (22.2, 30.4, 38.6)], r)
    for q in np.arange(6.5, 45, 4.1): band(b, M4, W4, q, .16, .06, 'brick_brown', bevel=0)
    for x in (1.1, 1.45): b.tube([(M4 @ [x, -.12, 5.8, 1])[:3], (M4 @ [x, -.12, 45, 1])[:3]], .05 if x < 1.2 else .03, 'metal_galv_dirty', 8)
    text(coll, 'STORAGE', M4 @ T(3.0, -.012, 33.5) @ R(90, 'y'), 2.6, 'bd_ghost', 0, width=15)
    ME, WE = EAST(106.4, 139, x4); facade(b, kit, ME, WE, 0, z4t - .1, 'brick_brown', [(q, 1.85, .85, steps(WE, 2.5, 1.7), 'lf') for q in np.arange(6.4, 43, 4.1)], r)
    for q in np.arange(6.4, 43, 4.1): band(b, ME, WE, q + 2.7, .2, .12, 'terracotta', joint=1.6)
    cornice(b, ME, WE, z4t, 'terracotta', .9, 1.4, .5, 2.0)
    b.quad((x4, 139, 0), (-22.2, 139, 0), (-22.2, 139, z4t), (x4, 139, z4t), 'brick_brown'); b.quad((-22.2, 139, 30), (-22.2, 106.4, 30), (-22.2, 106.4, z4t), (-22.2, 139, z4t), 'brick_brown')
    parapet_roof(b, -22.2, x4, 106.4, 139., z4t + .05, 'brick_brown', 'limestone', 'roof_tar', 1.2); prop(coll, 'tank_wood', T(-19.2, 121, 45.8), 1, r=2.1, h=4.0, leg=3.2)
    b.box((-40.6, 110, 0), (-39.7, 139, 30), 'interior_dark', 0, skip='z')
    for (x0, x1, y0, z, rf) in ((-97.6, -78.4, 105, 40.8, 'roof_silver'), (-77.1, -62.9, 109., 40., 'roof_tar'), (-62.9, -40.6, 105.8, 36.4, 'roof_gravel'), (-39.7, -22.2, 105., 33.2, 'roof_silver')):
        if x0 != -97.6: parapet_roof(b, x0, x1, y0, 139., z + .05, 'brick_brown', 'limestone', rf, 1.2)
        bb = bc if x0 == -97.6 else b; bb.quad((x1, 139, 0), (x0, 139, 0), (x0, 139, z - .1), (x1, 139, z - .1), 'brick_brown')
        bulkhead(bb, x1 - 7, x1 - 3, 126, 131, z - 1.2, 3., 'brick_brown')
        clutter(coll, b, x0 + 1, x1 - 1, y0 + 4, 138, z - 1.15, f'back{x0}', 13, [(x1 - 7.5, 125, x1 - 2.5, 132), (-70, 114, -62, 121), (-41, 104, -25, 110)])
    prop(coll, 'tank_wood', T(-66.5, 117.5, 38.8), 1, r=2.1, h=4.0, leg=3.2); prop(coll, 'tank_wood', T(-50, 121, 35.2), 2, r=2.0, h=3.8, leg=3.0)
    grey_shops(coll, b, kit, r); back_signs(coll, b); b.obj('bd_back', coll)
    # the cream loft must not shade the tan block's roof (sunlit in the plate), but the street between them stays in shade
    bc.obj('bd_cream', coll).visible_shadow = False; shadow_card('bd_cream_shade', coll, [((-97.5, 105.3, 0), (-78.5, 138.9, 25.5))])


def grey_shops(coll, b, kit, r):
    """Three-storey grey shops in front of brown 1, the grey base of brown 2, and the red shopfront."""
    g = 'stucco_grey'; x0, x1, y, z = -77.1, -63.1, 105., 13.5; M, W = SOUTH(x0, x1, y)
    facade(b, kit, M, W, 0, z - .1, g, [(10.0, 1.6, .8, [1.8, 5.25, 8.75, 12.2], 'sg'), (5.6, 2.2, 2.9, [2.4, 7., 11.6], 'sgw'), (.1, 2.9, 4.1, [2.45, 7., 11.55], 'sh3w')], r)
    cornice(b, M, W, z, g, .55, .85, .45); band(b, M, W, 8.9, .24, .14, g); band(b, M, W, 4.9, .3, .22, g)
    sb = T(-70.1, 105 - .12, 4.05); b.box((-6.8, 0, -.42), (6.8, .12, .42), 'bd_sign_cream', .015, sb); text(coll, 'MARLOW & FINCH  DRY GOODS', sb @ T(0, -.02), .62, 'metal_black')
    parapet_roof(b, x0, x1, y, 109., z + .05, g, g, 'roof_membrane_grey', .75, .3, skip='N'); b.box((x1, y, 0), (x1 + .02, 109, z), g)
    for i, x in enumerate((-75.6, -72.4, -66.5)): prop(coll, ('condenser', 'vent_mushroom', 'condenser')[i], T(x, 107.2, z - .7), i)
    awning(b, M, 5.1, 8.9, 3.45, .9, 'bd_awning_navy', .5)
    # base of brown 2: grey render 2 storeys high left, dark brick right, red shop
    x0, x1, y = -62.9, -40.6, 105.5; M, W = SOUTH(x0, x1, y)
    facade(b, kit, M @ T(0), 14.2, 0, 13.2, g, [(10.1, 1.6, .8, [6.7, 8.1, 10.4, 11.8], 'sg'), (6.0, 1.6, .8, [6.7, 8.1, 10.4, 11.8], 'sg'), (.1, 3.2, 3.9, [2.4, 6.9, 11.5], 'sh3')], r)
    MR = M @ T(14.2); facade(b, kit, MR, W - 14.2, 0, 13.2, 'brick_brown', [(10.1, 1.85, .85, [1.8, 5.3], 'lf'), (5.6, 2.2, 2.9, [2.2, 6.0], 'sgw'), (.1, 2.7, 2.5, [2.2, 5.7], 'ci_shop')], r)
    band(b, M, W, 13.1, .28, .3, 'limestone', joint=1.5); b.quad((x0, y, 13.37), (x1, y, 13.37), (x1, y + .35, 13.37), (x0, y + .35, 13.37), 'metal_galv_dirty'); band(b, M, W, 4.9, .25, .2, g)
    b.box((.3, -.22, 3.45), (14.0, .0, 4.75), 'bd_sign_red', .02, M); text(coll, 'ROSETTA PIZZA', M @ T(9.2, -.25, 4.1), .95, 'bd_sign_white')
    for a, c, k in ((.6, 4.6, 'bd_awning_red'), (5.0, 9.2, 'bd_awning_red'), (9.5, 13.8, 'bd_awning_green')): awning(b, M, a, c, 3.4, .8, k, .5)
    sign_box(b, M @ T(18.2, -.15, 3.75), 6.6, .85, 'bd_sign_teal', .15); text(coll, 'NORTHLINE OPTICAL', M @ T(18.2, -.2, 3.75), .5, 'bd_sign_white')
    # corner building base: stone piers, shops on both street faces
    M, W = SOUTH(-39.7, -16.2, 104.75); facade(b, kit, M, W, 0, 5.6, 'limestone', [(.1, 3.2, 3.9, [2.5, 7.1, 11.7, 16.3, 20.9], 'sh3')], r); b.box((-22.2, 104.85, 5.6), (-16.2, 106.5, 5.72), 'metal_galv_dirty', .02); band(b, M, W, 5.4, .35, .3, 'limestone', joint=1.6)
    for i in (0, 2, 3, 4): awning(b, M, .6 + 4.6 * i, 4.4 + 4.6 * i, 3.5, 1.1, ('bd_awning_green', 'bd_awning_navy', 'bd_awning_red', 'bd_awning_black', 'bd_awning_green')[i], .6)
    b.box((.4, -.14, 4.15), (W - .4, 0, 5.2), 'bd_sign_black', .02, M); text(coll, 'GOLDEN LOTUS TEA   *   HALSEY BOOKS   *   CAFE ORSO', M @ T(W / 2, -.17, 4.68), .62, 'bd_sign_cream', width=W - 2.2)
    M, W = EAST(104.75, 139, -16.2); ys = 3.2 + 4.6 * np.arange(7); facade(b, kit, M, W, 0, 5.6, 'limestone', [(.1, 3.2, 3.9, ys, 'sh3')], r); band(b, M, W, 5.4, .35, .3, 'limestone', joint=1.6)
    for i, q in enumerate(ys): awning(b, M, q - 1.9, q + 1.9, 3.5, 1.4, ('bd_awning_navy', 'bd_awning_green', 'bd_awning_red')[i % 3], .85)
    b.box((.4, -.14, 4.15), (W - .4, 0, 5.2), 'bd_sign_black', .02, M); text(coll, 'PALACE CAMERA   *   DELI & GRILL   *   UPTOWN RECORDS   *   FLOWERS', M @ T(W / 2, -.17, 4.68), .62, 'bd_sign_white', width=W - 3)


def back_signs(coll, b):
    # yellow painted panel on brown 1
    M = T(-74.8, 108.1, 24.0); sign_box(b, M, 5.2, 7.6, 'bd_sign_yellow', .3, 'metal_dark', .6); text(coll, 'WALK\nTHE\nCITY', M @ T(.5, -.05, .4), 1.55, 'bd_sign_cream', width=3.2)
    # red panel and its pole, brown 3
    M = T(-24.4, 104.0, 20.2); sign_box(b, M, 6.0, 7.8, 'bd_sign_red', .35, 'metal_dark', .65); text(coll, 'LANTERNA', M @ T(0, -.05, -1.1), .72, 'bd_sign_white', width=4.4)
    b.tube([(-21.3, 103.9, 15.6), (-21.3, 103.9, 26.6)], .09, 'metal_galv', 10); b.beam((-21.3, 103.9, 25.5), (-22.3, 105, 25.5), .08, .08, 'metal_galv')
    # grey banner sign projecting over the avenue pavement, reads from the south
    M = T(-19.5, 105.6, 15.8); sign_box(b, M, 4.0, 8.4, 'metal_galv', .4, 'metal_galv_dirty'); text(coll, 'ARCADE', M @ T(.6, -.05, .6) @ R(90, 'y'), 1.25, 'bd_sign_black', width=5.6)
    for z in (12.6, 18.6): b.beam((-19.5, 105.9, z), (-19.5, 106.5, z), .12, .12, 'metal_dark')
    # stack of black FITNESS flags, every other one swung round
    for i in range(7):
        z = 17.9 - 1.98 * i; a = (4, -24, 2, -10, 26, -22, 3)[i]; M = T(-60.0, 103.6, z) @ R(a) @ R((1, 7, -2, -9, 8, -6, 1)[i], 'y')
        b.box((-2.35, -.06, -.90), (2.35, .06, .90), 'bd_sign_black', .02, M); text(coll, 'FITNESS', M @ T(0, -.075, 0), 1.75, 'bd_sign_white', .01, width=4.3); text(coll, 'FITNESS', M @ T(0, .075, 0) @ R(180), 1.75, 'bd_sign_white', .01, width=4.3)
        b.beam((-60, 103.7, z), (-60, 105.6, z + .1), .07, .07, 'metal_dark')
    b.tube([(-60, 103.6, 3.9), (-60, 103.6, 18.6)], .07, 'metal_dark', 8)
    # roof billboard on brown 3
    M = T(-33.1, 107.2, 36.9); sign_box(b, M, 11.4, 5.6, 'bd_sign_black', .4, 'metal_dark'); b.box((-5.5, -.04, -2.6), (5.5, -.015, -1.75), 'bd_sign_green', 0, M)
    text(coll, 'SCOOTER\nWRECK?', M @ T(-1.4, -.05, .75), 1.55, 'bd_sign_white', width=6.6); text(coll, 'CALL  DOVER  &  PIKE', M @ T(0, -.06, -2.17), .55, 'bd_sign_white', width=7)
    for x in np.linspace(-38, -28, 6):
        b.beam((x, 107.7, 32.), (x, 107.7, 39.6), .14, .14, 'metal_rust_dark'); b.beam((x, 110.2, 32.1), (x, 107.8, 38.6), .1, .1, 'metal_rust_dark'); b.beam((x, 110.2, 32.1), (x, 107.8, 34.4), .07, .07, 'metal_rust_dark')
    b.box((-38.8, 106.0, 33.95), (-27.4, 106.9, 34.0), 'metal_galv_dirty'); b.tube([(-38.8, 106.0, 35.0), (-27.4, 106.0, 35.0)], .03, 'metal_galv', 6)
    for x in np.linspace(-38, -28.2, 5): b.beam((x, 106.9, 34.0), (x, 105.9, 33.8), .05, .05, 'metal_galv'); b.cbox((x, 105.9, 34.2), (.35, .25, .22), 'metal_dark', .02)


# ================================================================ further up the avenue
def avenue_north(coll, kit):
    b = MB('north'); r = rng('north')
    kit.define('nb', window_unit(1.2, 1.9, 'brick_red', 'limestone', 'metal_dark', 'dh', .22, 1, 'nb', .2)); kit.define('nt', window_unit(1.5, 1.95, 'brick_tan', 'limestone', 'metal_dark', 'dh', .24, 2, 'nt', .15))
    kit.define('ng', window_unit(1.1, 1.9, 'brick_grey', 'limestone', 'metal_dark', 'dh', .22, 1, 'ng', .2))
    # ---- right side: far corner of street B. Low front range, tall brown wall behind, white cornice along the avenue
    x0 = 11.4
    def block(xa, xb, ya, yb, z, m, key, w, p, faces='SW', shop=True, coping='limestone', roof='roof_tar', corn=True, n=9, zlow=0):
        for f in 'SWEN':
            M, W = dict(S=SOUTH(xa, xb, ya), W=WEST(ya, yb, xa), E=EAST(ya, yb, xb), N=NORTH(xa, xb, yb))[f]
            if f not in faces: wall(b, M, W, zlow, z - .1, [], m); continue
            xs = steps(W, p, 1.9); rows = [(q, 1.9 if key != 'nt' else 1.95, w, xs, key) for q in np.arange(6.2 if shop else zlow + 1.2, z - 3.2, 3.75)]
            if shop and zlow == 0: rows += [(.1, 3.2, 3.9, steps(W, 4.5, 2.5), 'sh3')]
            facade(b, kit, M, W, zlow, z - .1, m, rows, r, blank=.04)
            if shop and zlow == 0:
                band(b, M, W, 5.0, .35, .28, 'limestone', joint=1.6); b.box((.3, -.14, 3.7), (W - .3, 0, 4.85), ('bd_sign_black', 'bd_sign_teal', 'bd_sign_cream', 'bd_sign_red')[r.integers(0, 4)], .02, M)
                for q in steps(W, 4.5, 2.5): awning(b, M, q - 1.9, q + 1.9, 3.5, 1.3, ('bd_awning_navy', 'bd_awning_green', 'bd_awning_red', 'bd_awning_black')[r.integers(0, 4)], .8)
            for q in (z - 4.3, ): band(b, M, W, q, .25, .16, 'limestone', joint=1.6)
            if corn: cornice(b, M, W, z, 'limestone', .7, 1.2, .5)
        parapet_roof(b, xa, xb, ya, yb, z + .05, m, coping, roof, 1.1); clutter(coll, b, xa + 1, xb - 1, ya + 1, yb - 1, z - 1.05, f'av{xa}{ya}', n)
    block(x0, 46, 99.5, 106.5, 23.4, 'brick_brown', 'lf', .85, 2.1, 'SW', roof='roof_membrane_grey', n=6)
    block(x0 + 1.2, 46, 106.5, 128, 52., 'brick_brown', 'lf', .85, 2.4, 'SW', False, n=8)
    block(x0, 44, 128, 152, 34, 'brick_grey', 'ng', 1.1, 2.7, 'SW'); block(x0, 44, 170, 194, 42, 'brick_tan', 'nt', 1.5, 3.1, 'SW', roof='roof_silver'); block(x0, 44, 194, 230, 30, 'brick_red', 'nb', 1.2, 2.7, 'SW')
    prop(coll, 'tank_wood', T(22, 180, 41), 1, r=2.1, h=4.0, leg=3.2); prop(coll, 'tank_wood', T(27, 140, 33), 2, r=2.0, h=3.8, leg=3.0)
    # ---- left side: low corner shop leaves a gap for the sun shaft, then lofts
    block(-62, -17.5, 157, 170.8, 5.9, 'brick_red', 'nb', 1.2, 2.7, 'SE', roof='roof_silver', corn=False, n=10); block(-62, -29.2, 171, 197, 5.9, 'brick_red', 'nb', 1.2, 2.7, 'S', roof='roof_tar', corn=False, n=10)
    block(-29, -17.5, 171, 197, 47, 'brick_tan', 'nt', 1.5, 3.1, 'SE', n=3); block(-62, -17.5, 199, 230, 24, 'brick_grey', 'ng', 1.1, 2.7, 'SE', n=10)
    block(-100, -64, 157, 186, 27, 'brick_tan', 'nt', 1.5, 3.1, 'SE', False, n=8)
    # ---- corner sign with green strip over the pavement and the slim white blade beside it
    M = T(9.9, 98.6, 11.9); sign_box(b, M, 5.2, 6.2, 'bd_sign_black', .45, 'metal_dark'); b.box((-2.5, -.05, -3.0), (2.5, -.02, -1.9), 'bd_sign_green', 0, M); text(coll, 'SCOOTER\nWRECK?', M @ T(0, -.05, .6), .95, 'bd_sign_white', width=4.0)
    for z in (10., 14.): b.beam((11.0, 98.9, z), (11.5, 100., z), .14, .14, 'metal_dark')
    b.box((9.5, 100.6, 15.5), (10.3, 100.95, 22.6), 'metal_white', .02); b.box((9.45, 100.55, 22.4), (11.4, 101.0, 22.6), 'metal_grey', .02)
    for z in np.arange(16, 22.4, .42): b.cyl((9.9, 100.6, z), (9.9, 100.53, z), .09, 'bd_sign_white', 10)
    b.obj('bd_north', coll)


def tan_building(coll, kit):
    """Tan block left of MID: gravel roof at 11 m, ochre east wall on the pedestrian lane."""
    b = MB('tan'); r = rng('tan'); x0, x1, y0, y1, z = -88., -65.6, 28., 77.6, 11.2; m = 'stucco_cream'
    kit.define('tn', window_unit(1.35, 2.0, 'brick_tan', 'limestone', 'metal_dark', 'dh', .24, 1, 'tn', .12))
    for M, W, n in ((*EAST(y0, y1, x1), 14), (*SOUTH(x0, x1, y0), 6), (*NORTH(x0, x1, y1), 6)):
        xs = (np.arange(n) + .5) * W / n
        facade(b, kit, M, W, 0, z - .1, 'brick_tan', [(5.9, 2.0, 1.35, xs, 'tn'), (.1, 2.7, 2.5, xs, 'ci_shop')], r); band(b, M, W, 4.6, .3, .2, 'limestone', joint=1.6); cornice(b, M, W, z - .25, 'limestone', .5, .9, .45)
        for x in np.linspace(.3, W - .3, n + 1): b.box((x - .3, -.12, 0), (x + .3, 0, z - 1.3), 'brick_tan', .015, M)
        b.box((.5, -.12, 3.5), (W - .5, 0, 4.4), 'bd_sign_black', .015, M)
        for i, q in enumerate(xs):
            if i % 3 != 1: awning(b, M, q - 1.35, q + 1.35, 3.3, 1.2, ('bd_awning_green', 'bd_awning_red', 'bd_awning_navy', 'bd_awning_black')[i % 4], .75)
    text(coll, 'BOWERY HARDWARE   *   LUNCHEONETTE   *   TAILOR   *   PRINT & COPY', T(x1 + .15, (y0 + y1) / 2, 3.95) @ R(90), .6, 'bd_sign_cream', width=40)
    M, W = WEST(y0, y1, x0); wall(b, M, W, 0, z - .1, [], 'brick_tan')
    # two roofs: the rear one at full height, the front one a step lower behind the same street wall
    ym = 52.5; zs = z - 1.15; parapet_roof(b, x0, x1, ym, y1, z, 'brick_tan', 'limestone', 'roof_silver', .80, .4); parapet_roof(b, x0, x1, y0, ym - .9, z, 'brick_tan', 'limestone', 'roof_silver', z - zs, .4)
    b.quad((x0, ym - .95, zs - .4), (x1 - .3, ym - .95, zs - .4), (x1 - .3, ym + .05, zs - .4), (x0, ym + .05, zs - .4), 'interior_dark')
    broken_roof(b, x0 + .45, x1 - .45, ym + .45, y1 - .45, z - .80, r); broken_roof(b, x0 + .45, x1 - .45, y0 + .45, ym - 1.35, zs, r)
    bulkhead(b, -73.6, -70.4, 63, 68.0, z - .8, 2.7, m); bulkhead(b, -72.0, -69.4, 41.5, 45.0, zs, 2.5, 'brick_tan')
    east = ((-68.4, 73.6, 'condenser'), (-70.2, 74.2, 'condenser'), (-67.6, 58.6, 'skylight_pyramid'), (-70.6, 56.6, 'vent_mushroom'), (-67.5, 70.4, 'vent_goose'), (-72.4, 71.6, 'hatch'), (-67.9, 64.4, 'exhaust_hood'), (-68.0, 48.6, 'ac_pad'), (-70.9, 48.4, 'vent_mushroom'), (-67.6, 36.4, 'skylight_pyramid'), (-70.6, 33.0, 'condenser'), (-67.4, 41.0, 'vent_pipe'))
    for i, (px, py, k) in enumerate(east): prop(coll, k, T(px, py, (z - .80) if py > ym else zs) @ R((0, 90, 4, -7)[i % 4]), i % 3)
    for xa, ya, xb, yb in ((-68.4, 72.6, -73.0, 69.2), (-67.0, 60.4, -67.0, 69.6), (-68.0, 47.0, -70.0, 45.6)): b.tube([(xa, ya, (z - .64 if ya > ym else zs + .16)), (xb, ya, (z - .64 if ya > ym else zs + .16)), (xb, yb, (z - .64 if ya > ym else zs + .16))], .055, 'metal_galv_dirty', 8)
    clutter(coll, b, x0 + 1, -74.5, ym + 1, y1 - 1, z - .80, 'tanclut', 8); clutter(coll, b, x0 + 1, -73.5, y0 + 1, ym - 2, zs, 'tanclut2', 8); b.obj('bd_tan', coll)


def broken_roof(b, x0, x1, y0, y1, z, r):
    """Worn silver coating: flaked-off felt, white recoated patches with ragged outlines, and a drift of pale rubble."""
    area = (x1 - x0) * (y1 - y0)
    for i in range(int(area * .16)):
        c = (r.uniform(x0 + 1, x1 - 1), r.uniform(y0 + 1, y1 - 1)); n = int(r.integers(7, 12)); ra = r.uniform(.25, 1.15); e = r.uniform(.5, 1.5); t = np.sort(r.uniform(0, 2 * np.pi, n)); q = ra * r.uniform(.55, 1.1, n)
        P = np.c_[np.clip(c[0] + np.cos(t) * q * e, x0, x1), np.clip(c[1] + np.sin(t) * q / e, y0, y1)]
        b.prism(P, z - .01, z + .006 + .0006 * (i % 14), ('roof_tar', 'stucco_white_dirty', 'stucco_white_dirty', 'stucco_white_dirty', 'roof_membrane_grey')[r.integers(0, 5)])
    n = int(area * 5.5); hub = r.uniform((x0, y0), (x1, y1), (14, 2))
    for i in range(n):
        p = hub[r.integers(0, 14)] + r.normal(0, 1.5, 2) if r.random() < .6 else r.uniform((x0, y0), (x1, y1))
        if not (x0 < p[0] < x1 and y0 < p[1] < y1): continue
        s = min(.19, .03 + abs(r.normal(0, .045))); b.box((-s, -s * r.uniform(.5, 1), 0), (s, s * r.uniform(.5, 1), s * r.uniform(.5, 1.1)), ('stucco_white_dirty', 'limestone', 'concrete_clean', 'brick_tan')[r.choice(4, p=[.45, .25, .2, .1])], 0, T(p[0], p[1], z) @ R(r.uniform(0, 180)), None, 'z')


# ================================================================ off screen
def offscreen(coll):
    """Never in frame: boxes with flat window grids, for the sun's shadows and for what the glass reflects.
    Heights keep the solved sun shafts open: along the sun's path ground at x=-50 sees anything above .51 m per metre of distance."""
    b = MB('off'); r = rng('off'); mats = ['brick_tan', 'brick_brown', 'brick_red', 'limestone', 'concrete_clean', 'brick_grey']
    def mass(x0, x1, y0, y1, z, m, curtain_=False):
        b.box((x0, y0, 0), (x1, y1, z), m, 0, skip='z'); b.box((x0 + 3, y0 + 3, z), (x1 - 8, y1 - 5, z + 4), m, 0, skip='z')
        for M, W in (SOUTH(x0, x1, y0), NORTH(x0, x1, y1), EAST(y0, y1, x1), WEST(y0, y1, x0)):
            p, h, w = (1.9, 2.6, 1.7) if curtain_ else (3.2, 1.9, 1.5); zs = np.arange(5, z - 3, 3.6); xs = steps(W, p, 2.)
            X, Z = (k.ravel() for k in np.meshgrid(xs, zs)); n = len(X); k = r.random(n)
            for sel, g in ((k < .80, 'glass_window'), ((k >= .80) & (k < .96), 'bd_blind'), (k >= .96, 'bd_lit')):
                x, zz = X[sel], Z[sel]; c = len(x)
                if c: V = np.stack([np.c_[x - w / 2, 0 * x - .03, zz], np.c_[x + w / 2, 0 * x - .03, zz], np.c_[x + w / 2, 0 * x - .03, zz + h], np.c_[x - w / 2, 0 * x - .03, zz + h]], 1).reshape(-1, 3); b.add(V @ M[:3, :3].T + M[:3, 3], np.arange(4 * c).reshape(-1, 4), g)
    # west side, beyond the TOWER
    for i, (x0, x1, y0, y1, z) in enumerate(((-150, -108, -120, -60, 92), (-152, -110, -56, -14, 74), (-150, -112, 2, 46, 38), (-160, -112, 48, 72, 30), (-210, -160, -60, 10, 84), (-210, -164, 14, 72, 58), (-148, -101, 105, 140, 36), (-205, -152, 105, 150, 52),
                                             (-160, -110, -230, -126, 88), (-96, -50, -190, -140, 86), (-98, -48, -262, -200, 120))): mass(x0, x1, y0, y1, z, mats[i % 6], i in (4, 9))
    # behind the camera and to the right: what DARK1/DARK2 and the shop glass mirror
    for i, (x0, x1, y0, y1, z) in enumerate(((-44, -16, -330, -268, 118), (14, 48, -330, -262, 150), (52, 92, -345, -280, 96), (98, 140, -320, -240, 132), (-98, -50, -340, -276, 104), (76, 118, -232, -180, 88), (132, 170, -170, -60, 74), (134, 170, -54, 30, 98))): mass(x0, x1, y0, y1, z, mats[(i + 2) % 6], i in (1, 3))
    b.obj('bd_offscreen', coll)


def build():
    coll = collection(NAME); kit = Kit()
    dark_towers(coll, kit); step_tower(coll, kit); low_finned(coll, kit); right_edge(coll, kit)
    back_block(coll, kit); avenue_north(coll, kit); tan_building(coll, kit); offscreen(coll)
    kit.flush(coll)
    for k in ('ci_arch', 'ci_wide', 'ci_small'): bpy.data.objects['bd_' + k].visible_shadow = False      # windows of the cream loft, see back_block
