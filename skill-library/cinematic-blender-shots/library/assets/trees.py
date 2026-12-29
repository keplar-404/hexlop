"""Street trees (4 variants, 5-9 m), small plaza trees, shrubs and the dense hedge.

build()                               everything in collection('trees')
plant(name, spots, coll, seed)        spots = [(x, y, z, variant 0..3, scale, yaw_deg)]   variants: 0 = 5.2 m, 1 = 6.3 m, 2 = 7.4 m, 3 = 8.8 m tall
hedge(name, shrubs, coll, seed)       shrubs = [(x, y, z, rx, ry, rz)] leaf-clad mounds, base centre
Leaves are instanced clusters (about 14 folded leaves each) that flutter in the wind (4-D noise on scene time).
"""
from functools import lru_cache
from lib.core import *

# trunk position on the plan, ground height, variant, scale, yaw
TREES = [(-13.8, -24.0, .15, 2, .95, 10), (-12.75, -18.8, .15, 1, 1.0, 140), (-15.9, -66.6, .15, 1, 1.0, 250), (-44.6, -29.0, .45, 0, .88, 40), (-35.6, 1.1, .15, 0, .92, 80)]
TREES += [(8.6, 12.0, .50, 0, .95, 200), (-13.3, 110, .15, 1, .95, 30), (-13.2, 124, .15, 2, .9, 100), (-13.4, 137.5, .15, 2, 1.0, 310), (-13.3, 152, .15, 1, 1.05, 220), (-13.4, 168, .15, 3, .85, 10),
          (-13.2, 185, .15, 2, 1.0, 60), (-13.4, 200, .15, 1, 1.0, 120), (9.6, 108, .15, 1, .9, 20), (9.7, 143, .15, 2, .9, 170), (9.6, 158, .15, 1, 1.0, 260), (9.7, 174, .15, 2, .95, 90), (9.6, 192, .15, 2, 1.0, 330),
          (-46.5, 100.5, .15, 1, .9, 45), (-60.0, 100.6, .15, 0, 1.0, 15), (-32.0, 100.6, .15, 1, .85, 75), (-74.0, 100.6, .15, 1, .9, 5), (-27.5, -84.0, .15, 1, .9, 15)]


# ---------------------------------------------------------------- leaves
def _leaf_cluster(seed, mat_name, n=14, leaf=.105, spread=.30):
    """Twig with n folded, pointed leaves (4 tris each)."""
    r = rng(seed); b = MB(seed); tip = np.array([r.normal(0, .05), r.normal(0, .05), spread * 1.15])
    if mat_name == 'st_leaf': b.beam((0, 0, -.06), tip, .008, .008, 'st_bark')
    shape = np.array([[0, 0, 0], [.36, .32, .07], [.0, .5, 0], [-.36, .32, .07], [.30, .72, .05], [0, 1.12, -.10], [-.30, .72, .05]])
    F = np.array([[0, 1, 2], [0, 2, 3], [1, 4, 2], [3, 2, 6], [2, 4, 5], [2, 5, 6]])
    for k in range(n):
        s = leaf * r.uniform(.75, 1.3); at = tip * r.uniform(.1, 1) + r.normal(0, spread * .22, 3); out = r.uniform(0, 360)
        M = T(*at) @ R(out) @ R(r.normal(-8, 26), 'x') @ R(r.normal(0, 28), 'y') @ S(s)
        b.add(shape @ M[:3, :3].T + M[:3, 3], F, mat_name, shape[F][..., :2], None, False)
    return b.mesh(f'{seed}')


@lru_cache(maxsize=None)
def _clusters(kind):
    if kind == 'tree': return [_leaf_cluster(f'leafT{i}', 'st_leaf', 13, .115, .44) for i in range(5)]
    return [_leaf_cluster(f'leafH{i}', 'st_leaf_hedge', 15, .085, .17) for i in range(5)]


# ---------------------------------------------------------------- branching
def _skeleton(seed, height, crown_r, clear):
    """Recursive branching. Returns limbs [(pts, r0, r1)] and leaf anchor rows (position, direction)."""
    r = rng(seed); limbs = []; leaves = []
    top = np.array([0, 0, height]); mid = np.array([0, 0, clear + (height - clear) * .52]); half = (height - clear) * .56

    def grow(p, d, length, rad, level):
        reach = r.uniform(.72, 1.12); n = 5 if level < 2 else 4; pts = [p]; q = p.copy(); v = d / np.linalg.norm(d)
        for _ in range(n):
            v = v + r.normal(0, .13 + .05 * level, 3) + np.array([0, 0, .10 if level else .0]); e = (q - mid) / np.array([crown_r, crown_r, half])
            out = np.linalg.norm(e)
            if out > reach: v = v - .45 * e / out
            v = v / np.linalg.norm(v); q = q + v * length / n; pts.append(q)
        limbs.append((np.array(pts), rad, rad * (.62 if level < 3 else .35)))
        if level >= 2:
            for t in np.linspace(.25 if level > 2 else .5, 1, 5 if level > 2 else 3):
                k = min(int(t * n), n - 1); at = pts[k] + (pts[k + 1] - pts[k]) * (t * n - k); leaves.append((at, v))
        if level >= 3: return
        kids = (7, 5, 5)[level]
        for c in range(kids):
            t = r.uniform(.45, 1) if level else .42 + .58 * (c + .5) / kids; k = min(int(t * n), n - 1); at = pts[k] + (pts[k + 1] - pts[k]) * (t * n - k)
            a = c * 137.5 * math.pi / 180 + r.uniform(-.4, .4); spread = math.radians(r.uniform(38, 68) if level else r.uniform(42, 74) * (1.15 - .4 * (t - .42)))
            axis = v; u = np.cross(axis, [0, 0, 1.]) if abs(axis[2]) < .9 else np.cross(axis, [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(axis, u)
            dn = axis * math.cos(spread) + (u * math.cos(a) + w * math.sin(a)) * math.sin(spread); ln = length * r.uniform(.5, .72) if level else crown_r * r.uniform(.62, .95) * (1.15 - .35 * t)
            grow(at, dn, ln, rad * (.46 if level == 0 else .5), level + 1)
    grow(np.zeros(3), np.array([r.normal(0, .03), r.normal(0, .03), 1.]), height * .80, .035 + .0165 * height, 0)
    return limbs, leaves


@lru_cache(maxsize=None)
def _variant(i):
    """(wood mesh, leaf matrices[n,4,4])"""
    h, cr, cl = ((5.2, 1.75, 1.9), (6.3, 2.5, 2.1), (7.4, 3.0, 2.4), (8.8, 3.5, 2.8))[i]; limbs, anchors = _skeleton(f'tree{i}', h, cr, cl); b = MB(f'wood{i}'); r = rng(f'lv{i}')
    for P, r0, r1 in limbs:
        n = len(P); seg = 9 if r0 > .06 else (5 if r0 > .02 else 3); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        rad = np.linspace(r0, r1, n)
        if P[0][2] < .01: rad[0] *= 1.45
        u = np.cross(d[0], [0.2, .97, .1]); V = []
        for k in range(n):
            u = u - d[k] * (u @ d[k]); u /= np.linalg.norm(u); w = np.cross(d[k], u); a = np.arange(seg) * 2 * np.pi / seg; V.append(P[k] + rad[k] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
        j = np.arange(seg); q = (j + 1) % seg
        b.add(np.vstack(V), np.vstack([np.stack([j + k * seg, q + k * seg, q + (k + 1) * seg, j + (k + 1) * seg], 1) for k in range(n - 1)]), 'st_bark', None, None, True)
    M = []; per = (3, 3, 3, 4)[i]
    for at, v in anchors:
        for _ in range(per):
            d = v + r.normal(0, .75, 3) + np.array([0, 0, .25]); p = at + r.normal(0, .17, 3); m, _L = frame(p, p + d); M.append(m @ R(r.uniform(0, 360)) @ S(r.uniform(.75, 1.25)))
    return b.mesh(f'tree_wood_{i}'), np.array(M)


def _wind(obj, amount=.30, speed=.55):
    """Adds a small, spatially coherent rotation flutter to an instances() object."""
    g = next(m for m in obj.modifiers if m.type == 'NODES').node_group; N = g.nodes; out = next(n for n in N if n.type == 'GROUP_OUTPUT'); src = out.inputs[0].links[0].from_socket
    rot = N.new('GeometryNodeRotateInstances'); ps = N.new('GeometryNodeInputPosition'); tm = N.new('GeometryNodeInputSceneTime'); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = speed
    nz = N.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 2
    sb = N.new('ShaderNodeVectorMath'); sb.operation = 'SUBTRACT'; sb.inputs[1].default_value = (.5, .5, .5); sc = N.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = amount * 2
    L = g.links.new; L(tm.outputs['Seconds'], mu.inputs[0]); L(mu.outputs[0], nz.inputs['W']); L(ps.outputs[0], nz.inputs['Vector']); L(nz.outputs[1], sb.inputs[0]); L(sb.outputs[0], sc.inputs[0])
    L(src, rot.inputs['Instances']); L(sc.outputs[0], rot.inputs['Rotation']); L(rot.outputs[0], out.inputs[0])


def plant(name, spots, coll, seed=0):
    r = rng((name, seed)); M = []
    for x, y, z, v, s, yaw in spots:
        wood, lv = _variant(v); m = T(x, y, z - .02) @ R(yaw) @ S(s); place(wood, m, coll, f'{name}_wood'); M.append(m @ lv[r.random(len(lv)) < .96])
    o = instances(f'{name}_leaves', _clusters('tree'), np.concatenate(M), coll); _wind(o); return o


def hedge(name, shrubs, coll, seed=0):
    r = rng((name, seed)); M = []; core = MB(name)
    for x, y, z, rx, ry, rz in shrubs:
        A = r.uniform(0, 6.28, 4); nlat, nlon = 7, 12; th = np.linspace(0, np.pi / 2, nlat); ph = np.arange(nlon) * 2 * np.pi / nlon
        g, f = np.meshgrid(th, ph, indexing='ij'); w = .80 * (1 + .12 * np.sin(3 * f + A[0]) + .08 * np.sin(5 * g + A[1])); V = np.stack([x + rx * w * np.sin(g) * np.cos(f), y + ry * w * np.sin(g) * np.sin(f), z + rz * w * np.cos(g)], -1).reshape(-1, 3)
        k = (np.arange(nlat - 1)[:, None] * nlon + np.arange(nlon)).ravel(); q = (np.arange(nlat - 1)[:, None] * nlon + (np.arange(nlon) + 1) % nlon).ravel(); core.add(V, np.stack([k, k + nlon, q + nlon, q], 1), 'st_leaf_core', None, None, True)
        n = int(210 * (rx * ry + rx * rz + ry * rz) / .75); c = r.uniform(.02, 1, n); a = r.uniform(0, 2 * np.pi, n); s = np.sqrt(1 - c * c); d = np.stack([s * np.cos(a), s * np.sin(a), c], 1)
        lump = 1 + .13 * np.sin(4 * a + A[2]) * s + .10 * np.sin(7 * c + A[3] + 2 * a) + r.normal(0, .05, n); P = np.array([x, y, z]) + d * np.array([rx, ry, rz]) * (lump * .93)[:, None]
        N = d / np.array([rx, ry, rz]); N /= np.linalg.norm(N, axis=1, keepdims=True); N = N + r.normal(0, .42, (n, 3)) + np.array([0, 0, .25])
        for p, v in zip(P, N): m, _ = frame(p - v * .05, p + v); M.append(m @ R(r.uniform(0, 360)) @ S(r.uniform(.8, 1.35)))
    core.obj(f'{name}_core', coll); o = instances(f'{name}_leaves', _clusters('hedge'), np.array(M), coll); _wind(o, .14, .8); return o


def hedge_bed(x0, x1, y0, y1, z, seed, pitch=.95, south=None):
    """Rows of mounds filling a rectangle; south(x) optionally gives a slanted lower limit."""
    r = rng(seed); out = []; pts = []
    for _ in range(int((x1 - x0) * (y1 - y0) * 14)):                   # dart throwing: no rows, big and small bushes mixed
        s = pitch * r.choice([.42, .55, .68, .82], p=[.25, .3, .28, .17]); x, y = r.uniform(x0 + s * .55, x1 - s * .55), r.uniform(y0 + s * .6, y1 - s * .6)
        if south and y - s * .8 < south(x): continue
        if any((x - a) ** 2 + (y - b) ** 2 < (.60 * (s + c)) ** 2 for a, b, c in pts): continue
        pts.append((x, y, s)); out.append((x, y, z - .05, s, s * r.uniform(.85, 1.2), .30 + s * r.uniform(.75, 1.35)))
    return out


def build():
    from assets.street import PED_POTS
    c = collection('trees'); plant('tree', TREES, c)
    bed = hedge_bed(-30.15, -25.75, -49.4, -16.6, 1.42, 'bed', south=lambda x: -50.3 + (x + 30.15) * .56)
    west = hedge_bed(-52.4, -49.55, -24.4, -15.6, 1.05, 'west', 1.0)
    pots = [(x, y, .45 + .57, .64, .64, .9) for x, y in ((-48.9, -44.4), (-48.9, -33.2))] + [(8.55, y, .62, .62, .62, .75) for y in (19.0, 22.4, 25.8, 29.2, 36, 39.4, 50.5, 53.9, 57.3)]
    hedge('hedge', bed + west + pots, c); hedge('hedge_ped', [(-59.4, y, .77, .62, .62, .75) for y in PED_POTS], c)      # planters of the pedestrian street, see street._furnish
