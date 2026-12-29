"""ROOF KIT - finished rooftop props. 1 unit = 1 m. Everything is deterministic and cached (same kind+seed+params = shared mesh).

    from assets import kit_roof as K
    objs = K.put(kind, coll, matrix, seed=0, **params)      # matrix = 4x4, e.g. T(x,y,z) @ R(deg)

Base centre of every prop is the local origin, +Z up, its "front" faces local -Y. Returns the list of placed objects (body first,
then spinning rotors, already keyframed frame 0..241). REUSE SEEDS (2-4 per kind): each new (kind, seed, params) builds a new mesh.
Any *_mat / mat_* param takes a BRIEF material name.

KINDS (defaults shown; h = height, w = X size, d = Y size, r = radius)
  tank_wood(r=2.1, h=4.0, leg=2.2, roof='panel'|'shingle'|'metal', ladder_side=215, cage=True, pipes=True, body_mat='kit_cedar' (honey cedar; 'wood_tank' = greyer),
            roof_mat=None, steel_mat='metal_rust_dark')      cedar tank; steel stand of height leg, frame half size = 0.94 r; roof rise=.68 (x r). Total = leg+.3+h+.68 r
  tank_steel(r=3.2, h=7.0, leg=2.4, ladder_side=200, cage=True, courses=5, body_mat='metal_galv', roof_mat='metal_galv',
            steel_mat='metal_galv_dirty')                    riveted ring-seam tank on braced square frame, half size = 1.12 r
            (ladder_side = compass degrees CCW from +X of the ladder)
  fan(r=1.2, rpm=None, guard=False, blades=9, sh=None, shroud_mat='metal_galv', blade_mat='metal_alu')   axial fan, shroud height sh (=.42 r+.2)
  cooling_tower(w=4.6, d=7.0, h=3.6, nx=1, ny=1, frame='rail'|'cage'|None, intake='y'|'x'|'xy', fan_r=None, fan_at=None, hoops=True,
            ladder=True, pipes=True, guard=False, mat_case='metal_white', mat_trim='metal_galv')  h = deck height; fans rise ~.7 above,
            rail 1.1 above. fan_at=(x,y) moves a single fan. 'cage' = tubular frame standing .35 m outside the casing
  chiller_bank(w=4.6, d=3.2, h=1.5, n=(3,2), hoops=False, guard=True, mat_case='metal_white')   rows of condenser fans; n=(nx,ny) or a count
  rtu(w=2.2, d=4.6, h=1.6, fans=2, mat_case='metal_white')   packaged rooftop unit on curb, hood on the -Y end
  condenser(w=.95, h=1.0)    split_unit(w=.95, d=.38, h=.75)     window_ac(w=.66, d=.55, h=.42) (wall plane at y=0, hangs toward -Y, origin = sill)
  lattice_mast(h=22, w=1.15, panels=9, drums=5, panel_len=None, square=True, taper=.75, ladder=True, steel_mat='metal_galv')
  whips(n=4, h=4.5, spread=1.4)          sat_dish(r=.9, elev=38)        tv_aerial(h=3.2)
  skylight_ridge(w=2.2, d=4.5, h=.95)    skylight_pyramid(w=2.0, d=None, h=.9)      hatch(w=1.0, d=1.2, open=False)
  vent_goose(r=.16, h=1.0)   vent_mushroom(r=.35, h=.7)   vent_pipe(r=.06, h=.9)   turbine(r=.28, h=.8)
  stack(r=.42, h=2.6, n=3)   exhaust_hood(w=1.3, d=1.5, h=1.5)
  bulkhead(w=3.2, d=4.2, h=2.9, mat_wall='brick_tan')        stair penthouse, door on -Y, lamp, coping
  pallet() bucket_junk() plank_pile(l=3.2) tarp(w=2.2, d=3.0, h=.7, mat='kit_tarp_blue') gas_bottle(n=3) crates(n=4) sandbags(n=9)
  bird_spikes(l=2.0)  cable_spool(r=.45)  hvac_duct_stub(w=.9, h=1.2)  elec_box(w=.7, h=1.2)  ac_pad(w=2.4, d=2.4) (timber/steel sleepers)

REFERENCE SIZES (measured through the solved camera against refs/ungraded.png)
  P1 tanks     tank_wood r=1.95 h=3.8 leg=2.8 at (36.2,-118.8,113) and (41.3,-118.8,113)
  P2 tank      tank_wood r=2.3 h=4.6 leg=3.6 roof='metal' at (50.3,-111.2,113);  P2 cooling_tower w=4.8 d=6.4 h=2.9 fan_r=1.45 frame=None, centre ~(54,-120.1,113)
  R2 tank      tank_wood body_mat='metal_galv_dirty' roof='metal', body bottom centre ~(35,-82.6,92)

RUNS (world coordinates; pts = list of 3-D points; each returns its object)
  duct_run(coll, pts, w=.7, h=.5, seed=0, floor=None, mat='metal_galv')     pts = centre line; legs go down to z=floor (None = no legs)
  pipe_run(coll, pts, r=.08, n=2, seed=0, gap=None, floor=None, mat='metal_galv', valves=True, insul=False)  n parallel pipes; sleepers on z=floor
  cable_run(coll, pts, r=.016, n=5, seed=0, tray=False, spread=.25)          loose cables (or ladder tray); pts on the floor
  railing(coll, pts, h=1.05, seed=0, closed=False, bars=0, dp=1.5, toe=True, mat='metal_galv', r=.024)  pts at floor; bars = baluster spacing
  steel_grid(coll, origin, nx, ny, dx, dy, h, seed=0, beam=.32, joists=2, brace=True, missing=.0, plates=.15, mat='metal_rust')
                                        origin = min corner at column foot; nx*ny bays of dx*dy; h = top of steel
  truss(coll, p0, p1, h=1.2, seed=0, mat='metal_rust')                       p0,p1 = top-chord ends; hangs h below
  trestle(coll, w, d, h, seed=0, matrix=None, tiers=None, mat='metal_rust')  dense lattice trestle, base centre at matrix
  ladder(coll, p0, p1, cage=False, out=(0,-1,0), seed=0, mat='metal_galv')   p0 foot, p1 top; out = climber's side (away from the wall)
  parapet_cap(coll, pts, w=.35, h=.9, mat_wall='brick_tan', mat_cap='limestone', seed=0, closed=False, cap_h=.12, over=.05)
                                        pts = wall centre line at roof floor; wall + jointed coping stones + flashing + scuppers
  debris(coll, poly, z, density=.8, seed=0, puddles=.02, avoid=())           litter per m2 on a 2-D polygon; avoid = [(x0,y0,x1,y1),..]
  bolts(mb, pts, normal, r=.02, mat='metal_galv')                            helper: hex bolts baked in an MB
"""
import bpy
from typing import NamedTuple, Optional
from lib.core import *

F0, F1 = 0, 241                                  # rotor key range
DARK, GALV, RUST = 'interior_dark', 'metal_galv', 'metal_rust_dark'


# ================================================================ infrastructure
class Part(NamedTuple):
    mesh: object
    m: np.ndarray
    spin: Optional[tuple]                        # (signed rpm, blades)


KINDS, _CACHE = {}, {}


def kind(fn):
    KINDS[fn.__name__] = fn
    return fn


def _parts(name, seed, params):
    key = (name, seed, tuple(sorted((k, str(v)) for k, v in params.items())))
    if key not in _CACHE:
        fn = KINDS.get(name)
        if fn is None:
            raise KeyError(f'kit_roof: unknown kind {name!r}; have {sorted(KINDS)}')
        mb = MB(f'kr_{name}_{seed}')
        rotors = fn(mb, rng(f'{name}{seed}'), **params) or []
        _CACHE[key] = [Part(mb.mesh(f'KR_{name}_{len(_CACHE)}'), np.eye(4), None)] + rotors
    return _CACHE[key]


def put(kind, coll, matrix, seed=0, **params):
    M = np.asarray(matrix, float)
    out = []
    for i, p in enumerate(_parts(kind, seed, params)):
        W = M @ p.m
        o = place(p.mesh, W, coll, f'{kind}{"_rotor" if p.spin else ""}')
        if p.spin:
            _spin(o, W, *p.spin, phase=rng(f'{seed}{i}{np.round(W[:3, 3], 2)}').random())
        out.append(o)
    return out


def tris(name, seed=0, **params):
    """Triangles of one prop (all parts)."""
    return sum(len(p.mesh.loops) - 2*len(p.mesh.polygons) for p in _parts(name, seed, params))


def _fcurves(act):
    try:
        return list(act.fcurves)
    except AttributeError:
        return [f for la in act.layers for s in la.strips for cb in s.channelbags for f in cb.fcurves]


def _spin(o, W, rpm, blades, phase):
    """Constant spin about the rotor's own axis. Step per frame is kept under .36 of the blade spacing, so it never strobes."""
    lim = .36*360/blades
    step = float(np.clip(rpm*.25, -lim, lim))*(.9 + .1*phase)
    loc, rot, scl = Matrix(W.tolist()).decompose()
    e = rot.to_euler('ZYX')
    o.rotation_mode = 'ZYX'
    o.location, o.scale = loc, scl
    for f in (F0, F1):
        o.rotation_euler = (e.x, e.y, e.z + phase*6.283 + math.radians(step*f))
        o.keyframe_insert('rotation_euler', index=2, frame=f)
    for c in _fcurves(o.animation_data.action):
        c.extrapolation = 'LINEAR'
        for k in c.keyframe_points:
            k.interpolation = 'LINEAR'


# ================================================================ geometry helpers
def _v(*a): return np.array(a, float)


def _unit(v):
    v = np.asarray(v, float)
    return v/max(np.linalg.norm(v), 1e-9)


def _copies(mb, sub, mats):
    """Vectorised stamp: all copies of `sub` baked in mb, each with its own rnd."""
    mats = np.asarray(mats, float).reshape(-1, 4, 4)
    n = len(mats)
    if n == 0:
        return mb
    r = mb.r.random(n)
    for V, F, mt, uv, rd, sm in sub.b:
        VV = np.einsum('nij,kj->nki', mats[:, :3, :3], V) + mats[:, None, :3, 3]
        FF = (F[None] + (np.arange(n)*len(V))[:, None, None]).reshape(-1, F.shape[1])
        rr = (np.broadcast_to(rd, (len(F),))[None] + r[:, None]) % 1
        mb.add(VV.reshape(-1, 3), FF, mt, None if uv is None else np.tile(np.asarray(uv, float), (n, 1, 1)), rr.ravel(), sm)
    return mb


def _lathe(mb, prof, mat, seg=32, m=None, rnd=None, a0=0., a1=360., smooth=True):
    """Revolve a (r,z) profile about Z; outside = profile running upward. Corners stay crisp. Partial arcs allowed."""
    rnd = mb.r.random() if rnd is None else rnd
    full = a1 - a0 >= 359.9
    a = np.radians(a0 + np.arange(seg + (not full))*(a1 - a0)/seg)
    c = np.stack([np.cos(a), np.sin(a)], 1)
    n = len(c)
    i = np.arange(seg)
    j = (i + 1) % n if full else i + 1
    s = 0.
    for (ra, za), (rb, zb) in zip(prof[:-1], prof[1:]):
        L = math.hypot(rb - ra, zb - za)
        if L < 1e-6:
            continue
        V = np.vstack([np.c_[c*ra, np.full(n, za)], np.c_[c*rb, np.full(n, zb)]])
        w = math.radians(a1 - a0)/seg*max(ra, rb)
        if ra < 1e-6:
            F, uv = np.stack([i, j + n, i + n], 1), [[.5*w, 0], [w, L], [0, L]]
        elif rb < 1e-6:
            F, uv = np.stack([i, j, i + n], 1), [[0, 0], [w, 0], [.5*w, L]]
        else:
            F, uv = np.stack([i, j, j + n, i + n], 1), [[0, 0], [w, 0], [w, L], [0, L]]
        uv = np.tile(np.array(uv), (seg, 1, 1))
        uv[..., 0] += (i*w)[:, None]
        uv[..., 1] += s
        s += L
        W = V if m is None else V @ m[:3, :3].T + m[:3, 3]
        mb.add(W, F, mat, uv, rnd, smooth)
    return mb


def _torus(mb, c, R_, r, mat, seg=48, rs=5, m=None, rnd=None):
    a = np.arange(seg)*2*np.pi/seg
    b = np.arange(rs)*2*np.pi/rs
    A, B = np.meshgrid(a, b, indexing='ij')
    V = np.stack([(R_ + r*np.cos(B))*np.cos(A), (R_ + r*np.cos(B))*np.sin(A), r*np.sin(B)], -1).reshape(-1, 3)
    i, j = (k.ravel() for k in np.meshgrid(np.arange(seg), np.arange(rs), indexing='ij'))
    i2, j2 = (i + 1) % seg, (j + 1) % rs
    F = np.stack([i*rs + j, i2*rs + j, i2*rs + j2, i*rs + j2], 1)
    M = T(*c) if m is None else T(*c) @ m
    return mb.add(V @ M[:3, :3].T + M[:3, 3], F, mat, None, rnd, True)


def _blob(mb, c, rad, mat, rr, n=8, jit=.12, flat=None, rnd=None):
    """Lumpy ellipsoid (bags, pebbles, rags)."""
    rad = np.broadcast_to(np.asarray(rad, float), 3)
    t = np.linspace(0, np.pi, n//2 + 2)[1:-1]
    a = np.arange(n)*2*np.pi/n
    V = [[0, 0, -1.]] + [[math.sin(p)*math.cos(q), math.sin(p)*math.sin(q), -math.cos(p)] for p in t for q in a] + [[0, 0, 1.]]
    V = np.array(V)*(1 + rr.uniform(-jit, jit, (len(V), 1)))*rad
    if flat is not None:
        V[:, 2] = np.maximum(V[:, 2], flat)
    V += np.asarray(c, float)
    k = len(t)
    i = np.arange(n)
    j = (i + 1) % n
    F4 = [np.stack([1 + q*n + i, 1 + q*n + j, 1 + (q+1)*n + j, 1 + (q+1)*n + i], 1) for q in range(k - 1)]
    rnd = mb.r.random() if rnd is None else rnd
    if F4:
        mb.add(V, np.vstack(F4), mat, None, rnd, True)
    e = len(V) - 1
    mb.add(V, np.vstack([np.stack([np.zeros(n, int), 1 + j, 1 + i], 1), np.stack([np.full(n, e), 1 + (k-1)*n + i, 1 + (k-1)*n + j], 1)]), mat, None, rnd, True)
    return mb


def _facing(p, n, spin=0):
    """4x4 at p whose +Z is n."""
    p = np.asarray(p, float)
    m, _ = frame(p, p + np.asarray(n, float))
    return m @ R(spin) if spin else m


def _bolt_mb(r, h, mat):
    b = MB('bolt')
    b.cyl((0, 0, -.002), (0, 0, h), r, mat, 6, caps=False, smooth=False)
    a = np.arange(6)*np.pi/3
    b.add(np.c_[np.cos(a)*r, np.sin(a)*r, np.full(6, h)], np.arange(6), mat)
    return b


def bolts(mb, pts, normal, r=.02, mat=GALV, h=None):
    pts = np.asarray(pts, float).reshape(-1, 3)
    N = np.broadcast_to(np.asarray(normal, float), pts.shape)
    return _copies(mb, _bolt_mb(r, r*.9 if h is None else h, mat), [_facing(p, n) for p, n in zip(pts, N)])


def _face(O, U, V):
    """Local frame of a rectangle: x along U, y along V, z outward (U x V). Returns matrix, width, height."""
    O, U, V = (np.asarray(k, float) for k in (O, U, V))
    lu, lv = np.linalg.norm(U), np.linalg.norm(V)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = U/lu, V/lv, np.cross(U/lu, V/lv), O
    return m, lu, lv


def _bf(lo, hi, s):
    """_face of one side of a box: 'x' 'X' 'y' 'Y' 'Z' (lower case = min side), seen from outside, x to the right, y up."""
    (a, b, c), (d, e, f) = lo, hi
    return _face(*{'y': ((a, b, c), (d-a, 0, 0), (0, 0, f-c)), 'Y': ((d, e, c), (a-d, 0, 0), (0, 0, f-c)),
                   'X': ((d, b, c), (0, e-b, 0), (0, 0, f-c)), 'x': ((a, e, c), (0, b-e, 0), (0, 0, f-c)),
                   'Z': ((a, b, f), (d-a, 0, 0), (0, e-b, 0))}[s])


def _panels(mb, f, nu, nv, mat, gap=.016, th=.022, bevel=.006, screws=True, edge=.0, jit=.003, drop=0., mat2=None):
    """Sheet-metal skin: separate panels with open seams, screwed. f = (matrix,width,height). drop = chance of an off-colour replacement."""
    F, lu, lv = f
    us = np.linspace(edge, lu - edge, nu + 1)
    vs = np.linspace(edge, lv - edge, nv + 1)
    pts = []
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = us[i] + gap/2, us[i+1] - gap/2, vs[j] + gap/2, vs[j+1] - gap/2
            t = th + mb.r.uniform(-jit, jit)
            mt = mat2 if mat2 and mb.r.random() < drop else mat
            mb.box((a, c, -.01), (b, d, t), mt, bevel, F, skip='' if bevel else 'z')
            if screws:
                q = .035
                ny = max(2, int((d - c)/.45) + 1)
                pts += [(x, y, t) for x in (a+q, b-q) for y in np.linspace(c+q, d-q, ny)]
    if screws and pts:
        _copies(mb, _bolt_mb(.011, .007, mat), [F @ T(*p) for p in pts])
    return mb


def _louvre(mb, f, n, mat='metal_louvre_dark', depth=.11, th=.012, ang=42, back=True, back_d=.16, vert=False, broken=.02):
    """Real slats over a dark recess. The recess plane sits back_d behind the face."""
    F, lu, lv = f
    L, H = (lv, lu) if vert else (lu, lv)
    c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    sub = MB('slat')
    sub.box((0, -depth/2, -th/2), (L, depth/2, th/2), mat)
    sub.box((0, depth/2 - .012, th/2), (L, depth/2, th/2 + .018), mat)            # turned-down front lip
    ms = []
    for k in range(n):
        t = (k + .5)/n*H
        a = ang + mb.r.normal(0, .5) + (mb.r.uniform(-18, 18) if mb.r.random() < broken else 0)
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m = np.eye(4)
        if vert:
            m[:3, 0], m[:3, 1], m[:3, 2] = (0, 1, 0), (-s, 0, c), (c, 0, s)
            m[:3, 3] = (t, 0, -depth*.42)
        else:
            m[:3, 0], m[:3, 1], m[:3, 2] = (1, 0, 0), (0, -s, c), (0, -c, -s)
            m[:3, 3] = (0, t, -depth*.42)
        ms.append(F @ m)
    _copies(mb, sub, ms)
    if back:
        P = [F @ np.array([*p, -back_d, 1]) for p in ((0, 0), (lu, 0), (lu, lv), (0, lv))]
        mb.quad(*[p[:3] for p in P], DARK)
    return mb


def _frame_rect(mb, f, w, mat, th=.03, bevel=.006, back=.03):
    """Picture frame round a face rectangle."""
    F, lu, lv = f
    for lo, hi in (((0, 0), (lu, w)), ((0, lv-w), (lu, lv)), ((0, w), (w, lv-w)), ((lu-w, w), (lu, lv-w))):
        mb.box((*lo, -back), (*hi, th), mat, bevel, F)
    return mb


def _handle(mb, F, u, v, l=.16, mat='metal_dark', vert=True):
    a, b = ((u, v - l/2), (u, v + l/2)) if vert else ((u - l/2, v), (u + l/2, v))
    P = [(*a, 0), (*a, .05), (*b, .05), (*b, 0)]
    mb.tube([(F @ np.array([*p, 1]))[:3] for p in P], .009, mat, 6, bend=.02)


def _door(mb, F, u, v, w, h, mat, hinge=True, louvre=False, frame_mat=None):
    """Service door / access panel on a face frame, lower-left corner (u,v)."""
    mb.box((u - .05, v - .05, -.01), (u + w + .05, v + h + .05, .028), frame_mat or mat, .006, F)
    mb.box((u, v, 0), (u + w, v + h, .05), mat, .008, F)
    if hinge:
        for t in (.15, .5, .85):
            mb.cyl((F @ _v(u - .012, v + h*t - .06, .05, 1))[:3], (F @ _v(u - .012, v + h*t + .06, .05, 1))[:3], .014, 'metal_dark', 6)
    _handle(mb, F, u + w - .09, v + h*.48, mat='metal_dark')
    F = F @ T(0, 0, .05)
    if louvre:
        _louvre(mb, (F @ T(u + w*.2, v + h*.62, .004), w*.6, h*.25), 7, 'metal_dark', .05, .006, 40, back=True, back_d=.002, broken=0)
    return mb


def _placard(mb, F, u, v, w=.24, h=.17, mat='paint_yellow'):
    mb.box((u, v, .0), (u + w, v + h, .006), mat, 0, F)


def _flange(mb, p, n, r, mat, t=.03, seg=18, nb=8):
    p, n = np.asarray(p, float), _unit(n)
    m = _facing(p, n)
    _lathe(mb, [(0, -t), (r*1.65, -t), (r*1.65, t), (0, t)], mat, seg, m)
    a = np.arange(nb)*2*np.pi/nb
    q = np.c_[np.cos(a)*r*1.36, np.sin(a)*r*1.36, np.full(nb, t), np.ones(nb)] @ m.T
    q2 = np.c_[np.cos(a)*r*1.36, np.sin(a)*r*1.36, np.full(nb, -t), np.ones(nb)] @ m.T
    br = max(.008, r*.13)
    bolts(mb, q[:, :3], n, br, 'metal_dark')
    bolts(mb, q2[:, :3], -n, br, 'metal_dark')


def _valve(mb, p, axis, r, mat='metal_dark', wheel='paint_red', up=(0, 0, 1)):
    """Gate valve with hand wheel inline at p."""
    p, d, u = np.asarray(p, float), _unit(axis), _unit(up)
    m = _facing(p, d)
    _lathe(mb, [(r*1.05, -r*1.9), (r*1.5, -r), (r*1.5, r), (r*1.05, r*1.9)], mat, 14, m)
    for s in (-1, 1):
        _flange(mb, p + d*s*r*2.1, d, r, mat, max(.01, r*.18), 14, 6)
    mb.cyl(p, p + u*r*3.0, r*.85, mat, 10)
    mb.cyl(p + u*r*3.0, p + u*r*5.2, r*.22, GALV, 6)
    W = _facing(p + u*r*4.8, u)
    _torus(mb, (0, 0, 0), r*1.75, r*.17, wheel, 18, 5, W)
    for k in range(3):
        e = (W @ R(k*60) @ _v(r*1.75, 0, 0, 1))[:3]
        g = (W @ R(k*60) @ _v(-r*1.75, 0, 0, 1))[:3]
        mb.cyl(g, e, r*.13, wheel, 5, caps=False)


def _pipe(mb, pts, r, mat, seg=12, joint=2.6, bend=None, insul=False):
    """Pipe with couplings / insulation bands along its straight legs and at elbows."""
    P = np.asarray(pts, float)
    mb.tube(P, r, mat, seg, bend)
    b = 2.5*r if bend is None else bend
    ks = []
    for a, c in zip(P[:-1], P[1:]):
        L = np.linalg.norm(c - a)
        if L < .25:
            continue
        d = (c - a)/L
        n = int(L/(1.0 if insul else joint))
        ts = [b*1.05, L - b*1.05] if L > 2.6*b else [L/2]
        ts += [L*(k + 1)/(n + 1) for k in range(n)]
        for t in ts:
            ks.append((a + d*t, d))
    for p, d in ks:
        w = .025 if insul else r*.55
        mb.cyl(p - d*w, p + d*w, r*1.04 if insul else r*1.2 + .003, 'metal_alu' if insul else mat, seg)
    return mb


def _ladder(mb, p0, p1, out, mat=GALV, w=.46, cage=False, cage_z=2.2, standoff=.2, ext=0., brackets=True):
    """Fixed ladder from p0 (foot) to p1. out = climber's side."""
    p0, p1, o = np.asarray(p0, float), np.asarray(p1, float), _unit(out)
    d = _unit(p1 - p0)
    L = np.linalg.norm(p1 - p0)
    s = _unit(np.cross(d, o))
    for k in (-1, 1):
        a = p0 + s*k*w/2
        mb.beam(a, a + d*(L + ext), .012, .055, mat, up=o, rnd=.5)
        if ext:                                                                  # walk-through hoops at the top
            e = a + d*(L + ext)
            mb.tube([e, e + d*.12, e - o*.45 + d*.12, e - o*.45 - d*(ext + .0)], .017, mat, 6, bend=.12)
    n = int(L/.3)
    sub = MB('rung')
    sub.cyl((0, 0, -w/2), (0, 0, w/2), .012, mat, 6, caps=False)
    m, _ = frame(-s, s)
    ms = []
    for k in range(n + 1):
        q = m.copy()
        q[:3, 3] = p0 + d*(.15 + k*(L - .2)/max(n, 1))
        ms.append(q)
    _copies(mb, sub, ms)
    if brackets:
        for t in np.arange(.4, L, 1.8):
            for k in (-1, 1):
                a = p0 + d*t + s*k*w/2
                mb.beam(a, a - o*standoff, .04, .012, mat, up=d)
    if cage and L > cage_z + .6:
        z = np.arange(cage_z, L + ext + .05, .75)
        R0 = .37
        an = np.radians(np.linspace(-118, 118, 13))
        arc = lambda t, rr=R0: np.array([p0 + d*t + o*(.36 + rr*math.cos(a)) + s*rr*math.sin(a) for a in an])
        for t in z:
            P = np.vstack([p0 + d*t - s*w/2, arc(t), p0 + d*t + s*w/2])
            for q0, q1 in zip(P[:-1], P[1:]):
                mb.beam(q0, q1, .045, .007, mat, up=o if abs((q1-q0) @ o) < .9*np.linalg.norm(q1-q0) else s)
        for i in (0, 2, 4, 6, 8, 10, 12):
            a = p0 + o*(.36 + (R0 - .006)*math.cos(an[i])) + s*(R0 - .006)*math.sin(an[i])
            mb.beam(a + d*z[0], a + d*z[-1], .038, .007, mat, up=o*math.cos(an[i]) + s*math.sin(an[i]))
    return mb


def _rail(mb, pts, h=1.05, mat=GALV, r=.024, dp=1.5, mid=1, toe=False, closed=False, bars=0., foot=True):
    """Tubular guard rail on floor points."""
    P = np.asarray(pts, float)
    Q = np.vstack([P, P[:1]]) if closed else P
    up = _v(0, 0, 1)
    for k in range(mid + 1):
        z = h*(1 - k/(mid + 1))
        loop = Q + up*z
        if closed:
            s = (Q[0] + Q[1])/2 + up*z
            loop = np.vstack([s, Q[1:] + up*z, s])
        mb.tube(loop, r*(1 if k == 0 else .85), mat, 8, bend=.09 if k == 0 else .04, caps=not closed)
    for a, b in zip(Q[:-1], Q[1:]):
        L = np.linalg.norm(b - a)
        if L < .05:
            continue
        d = (b - a)/L
        n = max(1, int(round(L/dp)))
        for k in range(n + (0 if closed else 1)):
            p = a + d*L*k/n + d*(.0 if 0 < k < n else (.06 if k == 0 else -.06))
            mb.cyl(p, p + up*(h - r*.5), r*.95, mat, 8, caps=False)
            if foot:
                mb.cbox(p + up*.006, (.12, .12, .012), mat, 0, math.degrees(math.atan2(d[1], d[0])))
                _lathe(mb, [(r*1.6, .01), (r*1.6, .05), (r, .06)], mat, 8, T(*p))
        if bars:
            m = int(L/bars)
            sub = MB('bar')
            sub.box((-.009, -.009, .07), (.009, .009, h - r), mat)
            _copies(mb, sub, [T(*(a + d*L*(k + .5)/m)) for k in range(m)])
            mb.beam(a + up*.08, b + up*.08, .03, .02, mat)
        if toe:
            mb.beam(a + up*.07, b + up*.07, .006, .12, mat)
    return mb


def _xbrace(mb, a, b, c, d, w, mat, rod=False, gusset=True, n=None):
    """Cross bracing a->c and b->d with centre plate and end gussets. a,b lower; c above b, d above a (a-b-c-d round the panel)."""
    a, b, c, d = (np.asarray(k, float) for k in (a, b, c, d))
    n = _unit(np.cross(b - a, d - a)) if n is None else _unit(n)
    for i, (p, q) in enumerate(((a, c), (b, d))):
        o = n*(.5 - i)*w*.5
        if rod:
            mb.cyl(p + o, q + o, w/2, mat, 6, caps=False)
            e = _unit(q - p)
            t = p + e*np.linalg.norm(q - p)*.3 + o
            mb.cyl(t - e*.14, t + e*.14, w*.95, mat, 6)                          # turnbuckle
        else:
            mb.angle(p + o, q + o, w, mat, max(.008, w*.13), up=n)
    if gusset:
        g = max(.16, w*2.6)
        x = _unit(b - a)
        F, _, _ = _face((a + c)/2 - x*g/2 - _unit(d - a)*g/2, x*g, _unit(d - a)*g)
        mb.box((0, 0, -.006), (g, g, .006), mat, 0, F)
        for p, sx, sy in ((a, 1, 1), (b, -1, 1), (c, -1, -1), (d, 1, -1)):
            y = _unit(d - a)
            V = [p, p + x*sx*g*1.3, p + x*sx*g*1.3 + y*sy*g*.35, p + x*sx*g*.35 + y*sy*g*1.3, p + y*sy*g*1.3]
            V = np.array([v + n*.008 for v in V] + [v - n*.008 for v in V])
            f = np.arange(5)
            if sx*sy < 0:
                f = f[::-1]
            mb.add(V, f, mat)
            mb.add(V, (f + 5)[::-1], mat)
            i, j = f, np.roll(f, -1)
            mb.add(V, np.stack([j, i, i + 5, j + 5], 1), mat)
    return mb


def _foot(mb, p, mat, s=.42, pad=.16, pad_mat='concrete_dirty'):
    """Concrete plinth, base plate, anchor bolts; column starts at the returned z offset."""
    x, y, z = p
    if pad:
        mb.box((x - s*.7, y - s*.7, z - .02), (x + s*.7, y + s*.7, z + pad), pad_mat, .03)
    mb.box((x - s/2, y - s/2, z + pad), (x + s/2, y + s/2, z + pad + .025), mat, .004)
    q = s*.36
    bolts(mb, [(x + a*q, y + b*q, z + pad + .025) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .022, mat, .05)
    return pad + .025


def _stand(mb, half, leg, mat, beam=.24, col=.2, joists=6, style='x', timber=False):
    """Steel dunnage under a tank: 4 columns, perimeter + cross beams, bracing. Top of steel at z=leg."""
    c = [(-half, -half), (half, -half), (half, half), (-half, half)]
    zt = leg - (.14 if joists else 0)
    for x, y in c:
        z0 = _foot(mb, (x, y, 0), mat)
        mb.ibeam((x, y, z0), (x, y, zt - beam), col, col, mat, .018, up=(0, 1, 0))
        mb.box((x - col*.7, y - col*.7, zt - beam - .02), (x + col*.7, y + col*.7, zt - beam), mat)
    e = half + beam*.7
    for s in (-1, 1):
        mb.ibeam((-e, s*half, zt - beam/2), (e, s*half, zt - beam/2), beam*.7, beam, mat, .02)
        mb.ibeam((s*half, -half + .08, zt - beam/2 - .004), (s*half, half - .08, zt - beam/2 - .004), beam*.7, beam, mat, .02)
        for t in np.linspace(-.8, .8, 5):                                        # web stiffeners
            mb.box((t*half - .006, s*half - beam*.33, zt - beam + .02), (t*half + .006, s*half + beam*.33, zt - .02), mat)
    for k in range(joists):
        y = -half*1.02 + 2.04*half*k/(joists - 1)
        L = half + .16 + mb.r.uniform(-.04, .06)
        if timber:
            mb.box((-L, y - .06, zt), (L, y + .06, zt + .14), 'kit_board', .008)
        else:
            mb.ibeam((-L, y, zt + .07), (L, y, zt + .07), .1, .14, mat, .012)
    zl, zh = .42, zt - beam - .05
    for i in range(4):
        a, b = np.array(c[i]), np.array(c[(i+1) % 4])
        n = _v(*(_unit(np.r_[(a + b)/2, 0])))
        A, B = _v(*a, zl) + n*col*.55, _v(*b, zl) + n*col*.55
        up = _v(0, 0, zh - zl)
        if zh - zl < .5:
            continue
        if style == 'v':                                                         # inverted V braces meeting under the top beam
            m = (A + B)/2 + up
            for p in (A, B):
                mb.ibeam(p, m, .11, .11, mat, .012, up=n)
            mb.beam(m - _v(0, 0, .14) - n*.01, m + _v(0, 0, .12) - n*.01, .5, .02, mat, up=n)
        else:
            _xbrace(mb, A, B, B + up, A + up, .075, mat, n=n)
        mb.angle(A - _v(0, 0, .02), B - _v(0, 0, .02), .08, mat, .01, up=n)
    for s in (-1, 1):                                                            # plan bracing under the deck
        mb.angle((-half, -half*s, zt - beam*.9), (half, half*s, zt - beam*.9), .07, mat, .01)
    return zt + (.14 if joists else 0)


def _p(ang, r, z=0.):
    a = math.radians(ang)
    return _v(r*math.cos(a), r*math.sin(a), z)


def _q(ang, r):
    return _p(ang, r)[:2]


# ================================================================ tanks
def _cone_roof(mb, r, z, rise, mat, rr, style, over=.14, batten=None, seams=14, cap=None):
    R0 = r + over
    n = _unit((rise, R0))                                                        # (radial, z) outward normal
    sl = math.hypot(R0, rise)
    on = lambda a, t, off=0.: _p(a, R0*(1 - t) + n[0]*off, z + rise*t + n[1]*off)
    _lathe(mb, [(r - .02, z - .05), (R0 - .02, z - .05), (R0, z - .05), (R0, z + .012)], mat, 64)          # soffit, fascia
    if style == 'shingle':
        nc = max(6, int(sl/.17))
        for k in range(nc):
            t0, t1 = k/nc, min(1, (k + 1.25)/nc)
            q = max(8, int(2*np.pi*R0*(1 - t0)/.17))
            off = rr.random()*10
            for lift0, lift1, a, b in ((.022, .004, t0, t1),):
                e = np.radians(off + np.arange(q + 1)*360/q)
                j0 = rr.uniform(-.006, .012, q)
                ra, rb = R0*(1 - a) + n[0]*lift0, R0*(1 - b) + n[0]*lift1
                za, zb = z + rise*a + n[1]*lift0, z + rise*b + n[1]*lift1
                g = .006/max(R0*(1 - a), .1)
                A = np.stack([np.cos(e[:-1] + g)*ra, np.sin(e[:-1] + g)*ra, za - j0*.6], 1)
                B = np.stack([np.cos(e[1:] - g)*ra, np.sin(e[1:] - g)*ra, za - j0*.6], 1)
                C = np.stack([np.cos(e[1:] - g)*rb, np.sin(e[1:] - g)*rb, np.full(q, zb)], 1)
                D = np.stack([np.cos(e[:-1] + g)*rb, np.sin(e[:-1] + g)*rb, np.full(q, zb)], 1)
                dn = _v(0, 0, -.022)
                V = np.stack([A, B, C, D, A + dn, B + dn], 1).reshape(-1, 3)
                i = np.arange(q)[:, None]*6
                mb.add(V, np.vstack([i + [0, 1, 2, 3], i + [4, 5, 1, 0]]), mat, None, np.tile(rr.random(q), 2))
        _lathe(mb, [(R0*.985, z), (0, z + rise - .02)], 'metal_black', 48)
    else:
        w = 360/seams
        for k in range(seams):                                                   # separate wedge sheets, each lifts a little differently
            q = rr.uniform(0, .006)
            _lathe(mb, [(R0 + .015, z - .02 + q), (R0 + .015, z + .01 + q), (R0*.5, z + rise*.5 + .012 + q), (0, z + rise + .012 + q)], mat, 4,
                   a0=k*w + .25, a1=(k+1)*w - .25)
            if style == 'metal':
                mb.beam(on(k*w, -.004, .02), on(k*w, .97, .02), .018, .045, mat, up=(0, 0, 1))
            else:
                mb.beam(on(k*w, .0, .022), on(k*w, .95, .022), .07, .022, batten or mat, up=(0, 0, 1), bevel=.004)
        if style == 'metal':
            _torus(mb, (0, 0, z - .005), R0 + .015, .022, mat, 64, 6)
        else:                                                                    # mid ring of purlin battens + odd patches
            for k in range(3):
                a, t = rr.uniform(0, 360), rr.uniform(.15, .55)
                F, _, _ = _face(on(a, t, .016), _unit(_p(a + 90, 1))*1, _unit(on(a, t + .1) - on(a, t)))
                mb.box((-.25, 0, 0), (.25, .5, .014), rr.choice(['metal_galv_dirty', mat]), 0, F)
    # finial: vent collar with cap
    zt = z + rise
    c = cap or min(R0*.11, .27)
    _lathe(mb, [(c*1.5, zt - rise*.17), (c*1.5, zt - rise*.04), (c*1.1, zt)], GALV, 20)
    for k in range(4):
        mb.cyl(_p(k*90 + 45, c*.9, zt - .02), _p(k*90 + 45, c*.9, zt + .16), .014, GALV, 6)
    _lathe(mb, [(c*.1, zt + .13), (c*1.75, zt + .13), (c*1.8, zt + .15), (c*.3, zt + .15 + c*.8), (0, zt + .15 + c*.85)], GALV, 20)
    mb.cyl((0, 0, zt + .12 + c*.8), (0, 0, zt + .42 + c*.8), .016, GALV, 6)
    _blob(mb, (0, 0, zt + .45 + c*.8), .045, GALV, rr, 8, 0)
    return on


def _roof_hatch(mb, on, a, mat, lid):
    p, q = on(a, .12), on(a, .42)
    y = _unit(q - p)
    x = _unit(_p(a + 90, 1))
    F, _, _ = _face(on(a, .14) - x*.36, x, y)
    mb.box((0, 0, -.04), (.72, .72, .16), mat, .01, F)
    mb.box((-.05, -.05, .16), (.77, .77, .2), lid, .01, F)
    mb.box((.3, .68, .2), (.42, .8, .225), 'metal_dark', 0, F)
    _handle(mb, F @ T(0, 0, .2), .36, .12, .2, 'metal_dark', vert=False)
    s = _unit(np.cross(x, y))
    for k in (-1, 1):                                                            # grab ladder on the slope
        mb.cyl(on(a, -.02, .09) + x*(.0 + k*.21), on(a, .16, .09) + x*k*.21, .016, GALV, 6)
        mb.cyl(on(a, .42, .05) + x*k*.21, on(a, .85, .05) + x*k*.21, .014, GALV, 6)
    for t in np.arange(.46, .85, .07):
        mb.cyl(on(a, t, .05) - x*.21, on(a, t, .05) + x*.21, .011, GALV, 5)


def _tank_pipes(mb, r, zb, h, la, rr, mat=GALV, riser_r=.17):
    """Central insulated riser, overflow and feed pipes, valve set at the foot."""
    _pipe(mb, [(0, 0, 0), (0, 0, zb + .05)], riser_r, 'kit_insul', 18, insul=True)
    _flange(mb, (0, 0, .28), (0, 0, 1), riser_r*.8, 'metal_dark')
    y = -.35 if math.sin(math.radians(la)) > 0 else .35
    _pipe(mb, [(0, 0, .55), (.7, 0, .55), (.7, y*2.2, .55), (.7, y*2.2, 0)], .05, 'metal_dark', 10)
    _valve(mb, (.7, y*1.1, .55), (0, 1, 0), .05)
    a = la + 38                                                                  # overflow: near the rim, down the side, kicks out above the roof
    rp = r + .12
    P = [_p(a, r - .05, zb + h*.9), _p(a, rp, zb + h*.9), _p(a, rp, .32), _p(a, rp + .35, .16)]
    _pipe(mb, P, .055, mat, 10)
    a2 = la + 16
    P = [_p(a2, r - .02, zb + h*.96), _p(a2, rp, zb + h*.96), _p(a2, rp, zb - .2), _p(a2, r*.5, zb - .45), _p(a2, r*.5, 0)]
    _pipe(mb, P, .035, 'metal_dark', 8)
    for b, rr_ in ((a, .055), (a2, .035)):
        for z in np.arange(zb + .4, zb + h*.88, 1.1):
            _torus(mb, _p(b, rp, z), rr_ + .012, .01, mat, 10, 4)
            mb.beam(_p(b, r - .01, z), _p(b, rp - rr_, z), .04, .012, mat)
    # conduit + junction box for the float switch
    a3 = la - 22
    mb.tube([_p(a3, r*.8, zb + h + .1), _p(a3, r + .06, zb + h - .02), _p(a3, r + .06, zb + .3), _p(a3, r + .06, .9)], .016, 'metal_dark', 6, bend=.08)
    F = _facing(_p(a3, r + .05, 1.2), _p(a3, 1))
    mb.box((-.14, -.18, 0), (.14, .18, .12), 'metal_grey', .01, F)


@kind
def tank_wood(mb, rr, r=2.1, h=4.0, leg=2.2, roof='panel', ladder_side=215, cage=True, pipes=True, body_mat='kit_cedar', roof_mat=None,
              steel_mat=RUST, hoops=None, rise=.68):
    half = r*.94
    zs = _stand(mb, half, leg, steel_mat, joists=max(5, int(r*3.4)))
    nj = max(6, int(r*3.6))                                                      # timber chime joists, then the tank floor
    for k in range(nj):
        x = -r*.93 + 1.86*r*k/(nj - 1)
        L = math.sqrt(max(.1, (r*1.02)**2 - x*x)) + .05
        mb.box((x - .055, -L, zs), (x + .055, L, zs + .17), 'kit_board', .01)
    zb = zs + .17
    _lathe(mb, [(0, zb), (r - .05, zb), (r - .05, zb + .1)], body_mat, 48)
    # staves: individual boards with V joints, slightly uneven ends and offsets, tapering upward
    n = int(round(2*np.pi*r/.135))
    a = np.arange(n)*2*np.pi/n
    wd = np.pi/n
    off = rr.normal(0, .0025, n) + (rr.random(n) < .05)*-.008
    z0 = zb - .015 - rr.uniform(0, .015, n)
    z1 = zb + h + rr.uniform(0, .03, n)
    tp = .965
    ch = .013/r
    lv = 5                                                                       # slight barrel bulge over the height
    ts = np.linspace(0, 1, lv)
    rows = []
    for t in ts:
        R1 = r*(1 + (tp - 1)*t) + .012*math.sin(math.pi*t)
        for da, dr in ((-wd, -.022), (-wd + ch, 0), (wd - ch, 0), (wd, -.022)):
            q = R1 + dr + (off if dr == 0 else 0)
            rows.append(np.stack([q*np.cos(a + da), q*np.sin(a + da), z0 + (z1 - z0)*t], 1))
    V = np.stack(rows, 1)
    base = (np.arange(n)*len(rows))[:, None]
    rn = rr.random(n)
    F, rq, uv = [], [], []
    w = 2*r*wd
    for k in range(lv - 1):
        for j in range(3):
            q = k*4 + j
            F.append(base + [q, q+1, q+5, q+4])
            rq.append(rn)
            u = np.array([[j*w/3, ts[k]*h], [(j+1)*w/3, ts[k]*h], [(j+1)*w/3, ts[k+1]*h], [j*w/3, ts[k+1]*h]])
            uv.append(u[None] + np.stack([np.arange(n)*w, rn*3], 1)[:, None])
    mb.add(V.reshape(-1, 3), np.vstack(F), body_mat, np.concatenate(uv), np.concatenate(rq))
    _lathe(mb, [(r*tp - .08, zb + h - .06), (r*tp - .08, zb + h + .005), (r*tp - .0, zb + h + .005)][::-1], body_mat, 48)
    # hoops: spacing grows with height (water pressure), cast lugs staggered
    nh = hoops or max(8, int(round(h*2.9)))
    g = np.linspace(0, 1, nh)**1.38
    for k, t in enumerate(g):
        z = zb + .14 + t*(h - .4)
        u = (z - zb)/h
        R1 = r*(1 + (tp - 1)*u) + .012*math.sin(math.pi*u) + .010
        tilt = R(rr.normal(0, .12), 'x') @ R(rr.normal(0, .12), 'y')
        rn = rr.random()
        _torus(mb, (0, 0, z), R1, .016, steel_mat, 72, 5, tilt, rn)
        for s in range(2):
            b = (k*37 % 90) + 25 + s*180 + rr.uniform(-4, 4)
            F = np.eye(4)
            F[:3, 0], F[:3, 1], F[:3, 2], F[:3, 3] = _p(b + 90, 1), (0, 0, 1), -_p(b, -1), _p(b, R1 + .006, z)
            F[:3, 1] = np.cross(F[:3, 2], F[:3, 0])
            mb.box((-.075, -.03, -.012), (.075, .03, .035), steel_mat, .008, F, rn)
            for e in (-1, 1):
                q = F @ _v(e*.075, 0, .014, 1)
                q2 = F @ _v(e*.14, 0, .010, 1)
                mb.cyl(q[:3], q2[:3], .016, steel_mat, 6, rnd=rn)
    rm = roof_mat or {'panel': 'kit_cedar_roof', 'shingle': 'wood_tank_roof', 'metal': 'metal_galv_dirty'}[roof]
    on = _cone_roof(mb, r*tp, zb + h + .02, r*rise, rm, rr, roof, cap=.27 if roof == 'metal' else .13)
    _roof_hatch(mb, on, ladder_side, rm, GALV)
    o = _p(ladder_side, 1)
    _ladder(mb, _p(ladder_side, r + .2, .05), _p(ladder_side, r + .2, zb + h + .1), o, steel_mat if rr.random() < .5 else GALV, cage=cage, standoff=.2, ext=.55)
    if pipes:
        _tank_pipes(mb, r, zb, h, ladder_side, rr)


@kind
def tank_steel(mb, rr, r=3.2, h=7.0, leg=2.4, ladder_side=200, cage=True, courses=5, body_mat=GALV, roof_mat=GALV, steel_mat='metal_galv_dirty',
               pipes=True):
    half = r*1.12
    zs = _stand(mb, half, leg, steel_mat, beam=.32, col=.26, joists=0, style='v')
    for k in range(int(r*2.4)):                                                  # beams carrying the flat tank floor
        y = -r*.92 + 1.84*r*k/(int(r*2.4) - 1)
        mb.ibeam((-half, y, zs - .1), (half, y, zs - .1), .14, .2, steel_mat, .016)
    zb = zs + .02
    _lathe(mb, [(0, zb), (r + .07, zb), (r + .07, zb + .03), (r, zb + .03)], steel_mat, 64)
    z = zb + .03
    H = h/courses
    riv = []
    for k in range(courses):
        o = .008 if k % 2 else 0.
        R1 = r + o + rr.uniform(-.002, .002)
        ns, st = 5, rr.uniform(0, 72)
        for q in range(ns):                                                      # curved plates, each its own tone
            a0 = st + q*72
            _lathe(mb, [(R1, z), (R1, z + H)], body_mat, 16, a0=a0, a1=a0 + 72)
            _lathe(mb, [(R1, z + .01), (R1 + .012, z + .01), (R1 + .012, z + H - .01), (R1, z + H - .01)], body_mat, 2, a0=a0 - .9, a1=a0 + .9)
            riv += [(_p(a0 + e, R1 + .012, zz), _p(a0, 1)) for e in (-.55, .55) for zz in np.arange(z + .08, z + H - .05, .11)]
        if k:
            _lathe(mb, [(r, z - .075), (r + .02, z - .075), (r + .02, z + .075), (r, z + .075)], body_mat, 72)
            _torus(mb, (0, 0, z), r + .026, .03, 'metal_alu', 72, 6)
            _torus(mb, (0, 0, z + H*.42), r + .012, .022, body_mat, 72, 5)
            m = int(2*np.pi*r/.14)
            for s in (-.055, .055):
                riv += [(_p(q*360/m, r + .02, z + s), _p(q*360/m, 1)) for q in range(m)]
        z += H
    riv_mb = MB('rivet')
    _lathe(riv_mb, [(.016, 0), (.011, .009), (0, .013)], body_mat, 6)
    _copies(mb, riv_mb, [_facing(p, n) for p, n in riv])
    _lathe(mb, [(r, z - .12), (r + .03, z - .12), (r + .03, z), (r + .09, z), (r + .09, z + .02)], body_mat, 72)
    on = _cone_roof(mb, r, z + .03, r*.56, roof_mat, rr, 'metal', .1, seams=18)
    _roof_hatch(mb, on, ladder_side, roof_mat, roof_mat)
    _ladder(mb, _p(ladder_side, r + .24, zb - leg + .2), _p(ladder_side, r + .24, z + .1), _p(ladder_side, 1), GALV, cage=cage, standoff=.24, ext=.7)
    a = ladder_side + 60                                                         # shell manhole with davit
    F = _facing(_p(a, r, zb + 1.0), _p(a, 1))
    _lathe(mb, [(.36, -.05), (.36, .16), (.46, .16), (.46, .2), (0, .2)], body_mat, 24, F)
    an = np.arange(16)*np.pi/8
    q = np.c_[np.cos(an)*.41, np.sin(an)*.41, np.full(16, .2), np.ones(16)] @ F.T
    bolts(mb, q[:, :3], _p(a, 1), .02, 'metal_dark')
    if pipes:
        _tank_pipes(mb, r + .02, zb, h, ladder_side + 95, rr, riser_r=.2)


# ================================================================ fans and cooling plant
def _rotor(r, blades, mat, hand, pitch=(38, 20), chord=.29):
    """Twisted, cambered paddle blades on a domed hub. Cached; axis +Z, origin at the hub centre."""
    key = ('rotor', round(r, 3), blades, mat, hand, pitch, chord)
    if key in _CACHE:
        return _CACHE[key]
    mb = MB(str(key))
    b = MB('blade')
    ns, nc = 7, 5
    s = np.linspace(.2, .965, ns)
    u = np.linspace(-.5, .5, nc)
    S_, U = np.meshgrid(s, u, indexing='ij')
    q = (S_ - .2)/.765
    c = chord*r*(.62 + .5*q - .22*q**3)
    p = np.radians(pitch[0] + (pitch[1] - pitch[0])*q)
    th = r*.012
    def surf(sgn):
        cam = .11*c*(1 - 4*U**2) + sgn*th*(1 - .8*(2*np.abs(U))**2)
        y, z = U*c*np.cos(p) - cam*np.sin(p), U*c*np.sin(p) + cam*np.cos(p)
        return np.stack([S_*r - .05*r*(U**2)*4*(q > .9), hand*y, z], -1).reshape(-1, 3)
    k = (np.arange(ns - 1)[:, None]*nc + np.arange(nc - 1)).ravel()
    Fq = np.stack([k, k + nc, k + nc + 1, k + 1], 1)
    Fq = Fq if hand > 0 else Fq[:, ::-1]
    n = ns*nc
    b.add(surf(1), Fq, mat, None, 0, True)
    b.add(surf(-1), Fq[:, ::-1], mat, None, 0, True)
    V = np.vstack([surf(1), surf(-1)])
    edge = list(range(0, n, nc)) + list(range(n - nc + 1, n)) + list(range(n - nc - 1, 0, -nc))
    e = np.array(edge)
    f = np.array(list(range(nc - 2, 0, -1)), int)
    e = np.r_[e, f]
    e2 = np.roll(e, -1)
    Fe = np.stack([e, e2, e2 + n, e + n], 1)
    b.add(V, Fe[:, ::-1] if hand > 0 else Fe, mat, None, 0)
    b.cyl((r*.1, 0, 0), (r*.27, 0, 0), r*.032, 'metal_dark', 8)
    b.box((r*.2, -r*.05, -r*.02), (r*.3, r*.05, r*.02), mat, 0, R(-hand*pitch[0], 'x'))
    _copies(mb, b, [R(k*360/blades) for k in range(blades)])
    H = r*.15
    _lathe(mb, [(0, -H*.5), (H, -H*.5), (H, H*.35), (H*.82, H*.62), (H*.4, H*.82), (0, H*.88)], 'metal_grey', 20)
    _lathe(mb, [(H*1.35, -H*.12), (H*1.35, H*.12), (H, H*.12)], 'metal_dark', 20)
    an = np.arange(8)*np.pi/4
    bolts(mb, np.c_[np.cos(an)*H*1.17, np.sin(an)*H*1.17, np.full(8, H*.12)], (0, 0, 1), max(.008, r*.011), GALV)
    _CACHE[key] = mb.mesh(f'KR_rotor_{len(_CACHE)}')
    return _CACHE[key]


def _guard(mb, r, z, mat, rings=7, spokes=8, wr=.005):
    for k in range(1, rings + 1):
        _torus(mb, (0, 0, z + .04*(1 - (k/rings)**2)), r*k/rings, wr, mat, 32, 4)
    for k in range(spokes//2):
        a = k*360/spokes
        mb.tube([_p(a, -r, z), (0, 0, z + .045), _p(a, r, z)], wr*1.5, mat, 4, bend=.05, caps=False)


def _shroud(mb, r, sh, mat, guard=False, dark=True, struts=True, seg=None):
    """Fan stack: bell-mouth ring with rolled lip and ribs, dark well, motor and struts. Deck at z=0."""
    seg = seg or (48 if r > .6 else 28)
    t = .035 if r > .6 else .018
    Ro = r + t + .02
    _lathe(mb, [(Ro + .07 + t, 0), (Ro + .07 + t, .02), (Ro + t, .035), (Ro + t*.4, sh*.45), (Ro + t*.4, sh - .07), (Ro + t*1.6, sh - .03), (Ro + t*1.6, sh),
                (r + .012, sh), (r + .006, sh*.5), (r + .05, .0), (r + .05, -.02)], mat, seg)
    if r > .6:
        nr = 12
        for k in range(nr):                                                      # vertical flanges where the stack segments bolt together
            a = k*360/nr
            F, _, _ = _face(_p(a, Ro + t*.4, .03), _p(a, 1), (0, 0, 1))
            mb.box((0, 0, -.012), (.05, sh - .09, .012), mat, 0, F)
            if k % 3 == 0:
                bolts(mb, [_p(a, Ro + .04, z) + _p(a + 90, .014) for z in np.linspace(.1, sh - .14, 4)], _p(a + 90, 1), .011, 'metal_dark')
        bolts(mb, [_p(k*15 + 7, Ro + .05 + t, .02) for k in range(24)], (0, 0, 1), .012, 'metal_dark')
    if dark:
        _lathe(mb, [(r + .05, .012), (0, .012)], DARK, seg)
    if struts:
        zm = sh*.22
        for k in range(4 if r > .6 else 2):
            a = k*(90 if r > .6 else 180) + 20
            mb.cyl(_p(a, r*.12, zm), _p(a, r + .01, zm), r*.028 + .008, 'metal_dark', 8)
        mb.cyl((0, 0, .02), (0, 0, zm + r*.1), r*.13, 'metal_dark', 14)
        if r > .6:                                                               # drive shaft to the outside motor
            mb.cyl((0, 0, zm), (r + .02, 0, zm), .04, GALV, 8)
    if guard:
        _guard(mb, r + .02, sh + .012, 'metal_dark', 9 if r > .6 else 6, 8, .006 if r > .6 else .004)


def _add_fan(mb, rotors, rr, c, r, sh, blades, rpm=None, guard=False, mat=GALV, blade_mat='metal_alu', struts=True, chord=.29):
    sub = MB(f'sh{r}{sh}')
    _shroud(sub, r, sh, mat, guard, struts=struts)
    _copies(mb, sub, [T(*c) @ R(rr.integers(0, 4)*90 + rr.uniform(-4, 4))])
    hand = 1 if rr.random() < .65 else -1
    rp = rpm or (rr.uniform(62, 84) if r > .7 else rr.uniform(95, 120))
    rotors.append(Part(_rotor(r, blades, blade_mat, hand, chord=chord), T(c[0], c[1], c[2] + sh*.58), (hand*rp, blades)))


@kind
def fan(mb, rr, r=1.2, rpm=None, guard=False, blades=9, sh=None, shroud_mat=GALV, blade_mat='metal_alu'):
    rot = []
    _add_fan(mb, rot, rr, (0, 0, 0), r, sh or .42*r + .2, blades, rpm, guard, shroud_mat, blade_mat)
    return rot


def _skid(mb, w, d, z, mat='metal_dark', n=3):
    """I-beam dunnage on rubber pads below a unit, 0..z."""
    for x in np.linspace(-w/2 + .12, w/2 - .12, n):
        mb.ibeam((x, -d/2 - .12, z/2 + .03), (x, d/2 + .12, z/2 + .03), .14, z - .06, mat, .014)
        for y in np.linspace(-d/2 + .2, d/2 - .2, max(2, int(d/1.6))):
            mb.box((x - .16, y - .13, -.01), (x + .16, y + .13, .06), 'rubber_black', .01)


def _loop(w, d, z, c=0.):
    """Rounded-rectangle polyline (starts mid-edge) for closed tube rails."""
    a, b = w/2, d/2
    return [(0, -b, z), (a, -b, z), (a, b, z), (-a, b, z), (-a, -b, z), (0, -b, z)]


@kind
def cooling_tower(mb, rr, w=4.6, d=7.0, h=3.6, nx=1, ny=1, frame='rail', intake='y', fan_r=None, fan_at=None, hoops=True, ladder=True,
                  pipes=True, guard=False, mat_case='metal_white', mat_trim=GALV, rpm=None, blades=None):
    frame = 'cage' if frame is True else frame
    rot = []
    zs, zb = .32, .32 + min(.55, h*.16)
    X, Y = w/2, d/2
    _skid(mb, w, d, zs, n=max(3, int(w/1.5)))
    mb.box((-X - .06, -Y - .06, zs), (X + .06, Y + .06, zb), mat_case, .02)                      # collection basin with rolled flange
    for z in (zs + .02, zb - .03):
        mb.box((-X - .1, -Y - .1, z), (X + .1, Y + .1, z + .05), mat_trim, .012)
    mb.box((-X + .14, -Y + .14, zb), (X - .14, Y - .14, h - .06), DARK)
    cp = .13
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx*(X - cp/2), sy*(Y - cp/2)
            mb.box((x - cp/2, y - cp/2, zb), (x + cp/2, y + cp/2, h), mat_trim, .02)
    lo, hi = (-X, -Y, zb), (X, Y, h - .02)
    for s in 'xXyY':
        F, lu, lv = _bf(lo, hi, s)
        n = max(2, int(round((lu - 2*cp)/1.15)))
        us = np.linspace(cp, lu - cp, n + 1)
        if s.lower() in intake:                                                  # louvred air intake: real slats, mullions, sill
            tp_ = min(.34, lv*.14)
            mb.box((cp, lv - tp_, -.14), (lu - cp, lv, -.005), mat_case, .01, F)
            for a, b in zip(us[:-1], us[1:]):
                nv = 2 if lv > 2.6 else 1
                vs = np.linspace(.05, lv - tp_, nv + 1)
                for c0, c1 in zip(vs[:-1], vs[1:]):
                    _louvre(mb, (F @ T(a + .03, c0 + .02, -.03), b - a - .06, c1 - c0 - .05), max(5, int((c1 - c0)/.135)), depth=.15, back_d=.2)
                    mb.box((a, c1 - .035, -.09), (b, c1 + .025, .012), mat_trim, .006, F)
            for u in us:
                mb.box((u - .035, 0, -.12), (u + .035, lv - .02, .025), mat_trim, .008, F)
        else:                                                                    # ribbed casing: panels, pressed ribs, wrapped hoops
            _panels(mb, (F @ T(cp, 0, -.05), lu - 2*cp, lv), n, 2 if lv > 2.4 else 1, mat_case, th=.04)
            sub = MB('rib')
            sub.box((-.028, .1, -.02), (.028, lv - .12, .016), mat_case, .012)
            ks = []
            for a, b in zip(us[:-1], us[1:]):
                m = max(2, int((b - a)/.24))
                ks += [F @ T(a + (b - a)*(k + .5)/m, 0, -.005) for k in range(m)]
            _copies(mb, sub, ks)
            for u in us[1:-1]:
                mb.box((u - .04, 0, -.03), (u + .04, lv, .03), mat_trim, .01, F)
            if hoops:
                ins = min(.55, w*.14)
                for u in us:
                    mb.tube([(F @ _v(u, q, o, 1))[:3] for q, o in ((-.2, .10), (lv + .09, .10), (lv + .09, -ins), (lv + .0, -ins))], .035, mat_trim, 8, bend=.22)
                    for q in np.linspace(.3, lv - .4, 3):
                        mb.box((u - .03, q, .0), (u + .03, q + .05, .09), mat_trim, 0, F)
            k = max(1, n//2)
            dw = min(.75, us[1] - us[0] - .2)
            _door(mb, F @ T(0, 0, .0), us[k - 1] + .12, .12, dw, min(1.5, lv - .4), mat_case, louvre=True, frame_mat=mat_trim)
            _placard(mb, F @ T(0, 0, .018), us[-2] + .25, lv*.62, .34, .2, 'plastic_white')
            _placard(mb, F @ T(0, 0, .018), us[-2] + .28, lv*.62 - .26, .2, .2, 'paint_yellow')
    # deck: sheet panels, edge angle, seams
    f = _bf((-X - .03, -Y - .03, 0), (X + .03, Y + .03, h - .02), 'Z')
    _panels(mb, f, max(2, int(w/1.5)), max(2, int(d/1.4)), mat_case, gap=.014, th=.035, screws=True, drop=.12, mat2='metal_galv')
    zd = h + .015
    for s in 'xXyY':
        F, lu, lv = _bf((-X - .05, -Y - .05, h - .12), (X + .05, Y + .05, h + .05), s)
        mb.box((0, 0, -.006), (lu, lv, .012), mat_trim, .004, F)
    # fans
    if nx*ny == 1:
        fr = fan_r or min(w*.31, d*.31, 2.0)
        cs = [fan_at or (0, 0 if d < w*1.3 else Y - fr*1.25)]
    else:
        fr = fan_r or .39*min(w/nx, d/ny)
        cs = [((i + .5)*w/nx - X, (j + .5)*d/ny - Y) for j in range(ny) for i in range(nx)]
    sh = .24*fr + .24
    for c in cs:
        _add_fan(mb, rot, rr, (*c, zd), fr, sh, blades or (9 if fr > .9 else 7), rpm, guard, mat_trim)
        if fr > .9:                                                              # gear-motor bracket beside the stack
            a = math.degrees(math.atan2(-c[1], -c[0] + .01)) if (c[0] or c[1]) else 45
            p = _v(*c, zd) + _p(a, fr + .42)
            if abs(p[0]) < X - .3 and abs(p[1]) < Y - .3:
                mb.box(p - _v(.2, .16, 0), p + _v(.2, .16, .12), 'metal_dark', .01)
                mb.cyl(p + _v(-.22, 0, .26), p + _v(.22, 0, .26), .14, 'metal_green' if rr.random() < .4 else 'metal_grey', 14)
                for k in np.linspace(-.15, .15, 6):
                    _lathe(mb, [(.165, -.006), (.165, .006)], 'metal_grey', 14, T(*(p + _v(k, 0, .26))) @ R(90, 'y'))
    # distribution basins / hatches on the free deck strip
    free = (-Y, min(c[1] for c in cs) - fr - .2)
    if free[1] - free[0] > .9:
        L = free[1] - free[0] - .3
        for sx in (-1, 1):
            a, b = sorted((sx*.15, sx*(X - .55)))
            mb.box((a, free[0] + .2, zd), (b, free[0] + .2 + L, zd + .2), mat_case, .02)
            k = max(2, int(L/.8))
            for i in range(k):
                y0 = free[0] + .2 + L*i/k
                mb.box((a - .03, y0 + .012, zd + .2), (b + .03, y0 + L/k - .012, zd + .235 + rr.uniform(0, .01)), mat_case, .01)
                _handle(mb, T(0, 0, zd + .235), (a + b)/2, y0 + L/k/2, .2, vert=False)
        if pipes:                                                                # hot-water header tees into both basins
            y = free[0] + .2 + L*.5
            pr = .11
            _pipe(mb, [(X + .42, y, .3), (X + .42, y, h + .62), (-X*.45, y, h + .62), (-X*.45, y, h + .2)], pr, mat_trim, 14, bend=.28)
            mb.cyl((X*.45, y, h + .62), (X*.45, y, h + .2), pr, mat_trim, 14)
            _valve(mb, (X + .42, y, h*.45), (0, 0, 1), pr, up=(1, 0, 0))
            _flange(mb, (X*.45, y, h + .3), (0, 0, 1), pr, mat_trim)
            _flange(mb, (-X*.45, y, h + .3), (0, 0, 1), pr, mat_trim)
            for z in (h*.25, h*.75):
                mb.beam((X, y, z), (X + .42, y, z), .06, .04, mat_trim)
    elif pipes:
        _pipe(mb, [(X + .05, -Y*.6, h*.8), (X + .42, -Y*.6, h*.8), (X + .42, -Y*.6, .3), (X + .42, Y*.2, .3)], .1, mat_trim, 14, bend=.25)
        _valve(mb, (X + .42, -Y*.6, h*.4), (0, 0, 1), .1, up=(1, 0, 0))
        _flange(mb, (X + .07, -Y*.6, h*.8), (1, 0, 0), .1, mat_trim)
    # basin fittings: overflow, drain, make-up water
    for k, (y, q) in enumerate(((Y*.72, .07), (Y*.5, .05), (Y*.32, .035))):
        _pipe(mb, [(X + .02, y, zs + .2), (X + .3, y, zs + .2), (X + .3, y, .0)], q, 'metal_dark' if k else mat_trim, 10)
        if k:
            _valve(mb, (X + .3, y, .24), (0, 0, 1), q*.8, up=(1, 0, 0))
    F, lu, lv = _bf(lo, hi, 'X')
    mb.box((lu*.5 - .25, lv*.4, .03), (lu*.5 + .25, lv*.4 + .7, .22), 'metal_grey', .012, F)        # control box + conduit
    _handle(mb, F @ T(0, 0, .22), lu*.5 + .17, lv*.4 + .35, .12)
    mb.tube([(F @ _v(lu*.5, v, .12, 1))[:3] for v in (lv*.4, -zb + .05)], .02, 'metal_dark', 6)
    if frame == 'cage':
        e = .35
        W_, D_ = w + 2*e, d + 2*e
        for z, q in ((h + 1.15, .032), (h + .6, .026), (h - .1, .03), (h*.5, .026)):
            mb.tube(_loop(W_, D_, z), q, mat_trim, 8, bend=.28, caps=False)
        for sx in (-1, 1):
            for y in np.linspace(-D_/2 + .28, D_/2 - .28, max(2, int(round(d/1.8)) + 1)):
                mb.cyl((sx*W_/2, y, 0), (sx*W_/2, y, h + 1.15), .032, mat_trim, 8, caps=False)
                mb.cbox((sx*W_/2, y, .008), (.2, .2, .016), mat_trim)
                mb.cyl((sx*W_/2, y, h - .1), (sx*X, y, h - .1), .022, mat_trim, 6, caps=False)
        for sy in (-1, 1):
            for x in np.linspace(-W_/2 + .28, W_/2 - .28, max(2, int(round(w/2.0)) + 1)):
                mb.cyl((x, sy*D_/2, 0), (x, sy*D_/2, h + 1.15), .032, mat_trim, 8, caps=False)
                mb.cbox((x, sy*D_/2, .008), (.2, .2, .016), mat_trim)
    elif frame == 'rail':
        _rail(mb, [(-X + .02, -Y + .02, h + .04), (X - .02, -Y + .02, h + .04), (X - .02, Y - .02, h + .04), (-X + .02, Y - .02, h + .04)], 1.1, mat_trim, .025,
              1.5, 1, closed=True, toe=False)
    if ladder:
        off = .62 if frame == 'cage' else .3
        _ladder(mb, (-X - off, Y*.45, 0), (-X - off, Y*.45, h + .05), (-1, 0, 0), mat_trim, cage=h > 3.2, cage_z=2.1, standoff=off - .02, ext=1.0)
    return rot


@kind
def chiller_bank(mb, rr, w=4.6, d=3.2, h=1.5, n=(3, 2), hoops=False, guard=True, mat_case='metal_white', mat_trim=GALV, rpm=None, blades=6):
    rot = []
    if isinstance(n, int):
        a = max(1, round(math.sqrt(n*w/d)))
        n = (a, max(1, round(n/a)))
    nx, ny = n
    X, Y, zs = w/2, d/2, .24
    _skid(mb, w, d, zs, n=max(2, int(w/1.6)))
    mb.box((-X, -Y, zs), (X, Y, zs + .14), mat_trim, .015)
    mb.box((-X + .12, -Y + .12, zs + .1), (X - .12, Y - .12, h - .1), DARK)
    top = h - min(.28, h*.2)
    mb.box((-X - .02, -Y - .02, top), (X + .02, Y + .02, h - .01), mat_case, .012)
    for s in 'xXyY':
        F, lu, lv = _bf((-X, -Y, zs + .14), (X, Y, top), s)
        m = max(2, int(round(lu/1.2)))
        us = np.linspace(0, lu, m + 1)
        svc = rr.integers(0, m) if s in 'yY' else -1
        for k, (a, b) in enumerate(zip(us[:-1], us[1:])):
            if k == svc:                                                         # electrical section with doors
                mb.box((a + .05, .01, -.08), (b - .05, lv - .01, -.01), mat_case, 0, F)
                _door(mb, F @ T(0, 0, -.01), a + .12, .08, (b - a) - .24, lv - .16, mat_case)
                _placard(mb, F @ T(0, 0, .041), a + .25, lv*.7, .16, .16)
            else:
                _louvre(mb, (F @ T(a + .05, .03, -.015), b - a - .1, lv - .06), max(8, int(lv/.062)), 'metal_louvre_dark', .055, .006, 30, back_d=.09, broken=0)
                if lv > 1.4:
                    mb.box((a, lv*.5 - .03, -.05), (b, lv*.5 + .03, .012), mat_trim, 0, F)
        for u in us:
            mb.box((u - .045, 0, -.09), (u + .045, lv, .016), mat_case if u in (us[0], us[-1]) else mat_trim, .008, F)
        if hoops and s in 'xX':
            for u in np.linspace(.2, lu - .2, max(3, int(lu/1.25))):             # bent tube bumpers curling off the deck
                mb.tube([(F @ _v(u, v, o, 1))[:3] for v, o in ((-.3, .34), (lv*.97, .34), (lv + (h - top) + .12, -.1), (lv + (h - top), -.45))], .04, mat_trim, 8, bend=.3)
                mb.cyl((F @ _v(u, lv*.4, .34, 1))[:3], (F @ _v(u, lv*.4, 0, 1))[:3], .025, mat_trim, 6, caps=False)
    _panels(mb, _bf((-X - .02, -Y - .02, 0), (X + .02, Y + .02, h - .012), 'Z'), nx, ny, mat_case, th=.022, drop=.1, mat2='metal_galv')
    r = .39*min(w/nx, d/ny)
    for j in range(ny):
        for i in range(nx):
            c = ((i + .5)*w/nx - X, (j + .5)*d/ny - Y, h + .006)
            _add_fan(mb, rot, rr, c, r, .12 + .2*r, blades, rpm, guard, mat_trim, chord=.5)
    _pipe(mb, [(X - .02, Y*.55, zs + .5), (X + .3, Y*.55, zs + .5), (X + .3, Y*.55, .08), (X + .3, -Y, .08)], .055, 'kit_insul', 12, insul=True)
    _pipe(mb, [(X - .02, Y*.75, zs + .36), (X + .45, Y*.75, zs + .36), (X + .45, Y*.75, .06), (X + .45, -Y, .06)], .035, 'kit_insul', 10, insul=True)
    _valve(mb, (X + .3, 0, .08), (0, 1, 0), .05)
    for sx in (-1, 1):
        for sy in (-1, 1):                                                       # lifting lugs
            F = T(sx*(X - .08), sy*(Y + .02), h - .02)
            mb.box((-.05, -.008, 0), (.05, .008, .11), mat_trim, 0, F)
    return rot


# ================================================================ masts, antennas
@kind
def lattice_mast(mb, rr, h=22.0, w=1.15, panels=9, drums=5, panel_len=None, square=True, taper=.75, ladder=True, steel_mat=GALV):
    ns = 4 if square else 3
    R0 = w/2/math.sin(math.pi/ns)
    a0 = 45 if square else 90
    ang = [a0 + k*360/ns for k in range(ns)]
    rad = lambda z: R0*(1 - (1 - taper)*z/h)
    leg = lambda k, z: _p(ang[k % ns], rad(z), z)
    mb.box((-w*.95, -w*.95, -.02), (w*.95, w*.95, .3), 'concrete_dirty', .04)
    nb = max(6, int(round(h/(w*1.02))))
    zs = np.linspace(.3, h, nb + 1)
    for k in range(ns):
        _bolt_plate = _p(ang[k], rad(0))
        mb.cbox((_bolt_plate[0], _bolt_plate[1], .32), (.34, .34, .04), steel_mat, .005, ang[k])
        bolts(mb, [(_bolt_plate[0] + a*.12, _bolt_plate[1] + b*.12, .34) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .02, steel_mat, .05)
        for z0, z1 in zip(np.linspace(.3, h, 5)[:-1], np.linspace(.3, h, 5)[1:]):                  # leg sections joined by flanges
            if square:
                d = -_p(ang[k], 1)
                mb.angle(leg(k, z0), leg(k, z1), .11, steel_mat, .016, up=_p(ang[k] - 45, -1))
            else:
                mb.cyl(leg(k, z0), leg(k, z1), .055, steel_mat, 10)
            p = leg(k, z1)
            if z1 < h - .1:
                mb.cbox(p, (.2, .2, .05), steel_mat, .004, ang[k])
                bolts(mb, [p + _p(ang[k] + q*90 + 45, .1, .025) for q in range(4)], (0, 0, 1), .015, steel_mat)
    for i, (z0, z1) in enumerate(zip(zs[:-1], zs[1:])):
        for k in range(ns):
            A, B, C, D = leg(k, z0), leg(k+1, z0), leg(k+1, z1), leg(k, z1)
            n = _p(ang[k] + 180/ns, 1)
            sw = .055
            mb.angle(A, B, sw, steel_mat, .008, up=n)
            mb.angle(A + n*.012, C + n*.012, sw, steel_mat, .008, up=n)
            mb.angle(B - n*.012, D - n*.012, sw, steel_mat, .008, up=n)
            x = _unit(B - A)
            for P_, s in ((A, 1), (B, -1)):                                     # gusset plates at the nodes
                F, _, _ = _face(P_ + x*(.02 if s > 0 else -.2) - _v(0, 0, .12) + n*.016, x*.18, _v(0, 0, .24))
                mb.box((0, 0, 0), (.18, .24, .01), steel_mat, 0, F)
            c = (A + B + C + D)/4
            mb.beam(c - _v(0, 0, .06), c + _v(0, 0, .06), .12, .02, steel_mat, up=n)
        if i % 3 == 0:
            for k in range(ns//2):
                mb.angle(leg(k, z0), leg(k + 2, z0), .05, steel_mat, .008)
    top = leg(0, h)*0 + _v(0, 0, h)
    mb.prism([leg(k, h)[:2]*1.06 for k in range(ns)], h - .02, h + .03, steel_mat, bottom=True)
    if ladder:
        y = rad(0)*math.cos(math.pi/ns)
        y1 = rad(h)*math.cos(math.pi/ns)
        _ladder(mb, (0, -y + .16, .4), (0, -y1 + .13, h), (0, 1, 0), steel_mat, w=.38, standoff=.1)
    # feeder cables on a ladder tray up the back face, then out to the antennas
    f = ns//2 if square else 1
    mid = lambda z, off=0.: _p(ang[f] + 180/ns, rad(z)*math.cos(math.pi/ns) + off, z)
    n = _p(ang[f] + 180/ns, 1)
    t = _unit(np.cross((0, 0, 1), n))
    for s in (-1, 1):
        mb.beam(mid(.5, .09) + t*s*.24, mid(h*.97, .09) + t*s*.24, .02, .07, steel_mat, up=n)
    for z in np.arange(.8, h*.97, .6):
        mb.beam(mid(z, .07) - t*.24, mid(z, .07) + t*.24, .03, .02, steel_mat)
    zt_ = np.arange(.15, h*.97, 1.2)
    for k in range(15):
        o = (k % 8 - 3.5)*.055
        top_z = h*rr.uniform(.55, .97)
        zz = [z for z in zt_ if z < top_z]
        P = [mid(max(z, .15), .13 + (.04 if k > 7 else 0) + rr.uniform(0, .015)) + t*(o + rr.normal(0, .006)) for z in zz]
        mb.tube(P, rr.choice([.012, .016, .022]), 'rubber_black', 5, bend=.2)
        if len(P) > 2 and k < 12:
            q = P[-1]
            e = leg(int(rr.integers(0, ns)), min(h - .2, q[2] + rr.uniform(.2, 1.2)))            # jumper tied back to a mast leg
            mb.tube([q, q + _v(0, 0, .3), q*.4 + e*.6 + (e - _v(0, 0, e[2]))*.25 - _v(0, 0, rr.uniform(.2, .6)), e], .012, 'rubber_black', 5, bend=.25)
    # antennas: long white sector panels / tubular radomes on pipe stand-offs
    rows = max(1, math.ceil(panels/4.0))
    for i in range(panels):
        row = i//4
        Lp = (panel_len or h*.2)*rr.uniform(.55, 1.12)
        zc = h*(.955 - .20*row) - Lp/2 + rr.uniform(-.5, .9)
        a = (i % 4)*90 + rr.uniform(-20, 20) + row*38 + 20
        so = R0 + rr.uniform(.45, .95)
        c = _p(a, so, zc)
        x, n = _p(a + 90, 1), _p(a, 1)
        mb.cyl(c - n*.2 - _v(0, 0, Lp*.56), c - n*.2 + _v(0, 0, Lp*.56), .042, steel_mat, 10)                  # mast pipe
        for s in (-1, 1):
            z = zc + s*Lp*.36
            r0 = rad(np.clip(z, 0, h))*.82
            for e in (-1, 1):
                mb.beam(_p(a, r0, z) + x*e*.2, c*_v(1, 1, 0) - n*.2 + _v(0, 0, z) + x*e*.03, .05, .05, steel_mat)
            mb.cbox(c*_v(1, 1, 0) - n*.11 + _v(0, 0, z), (.2, .16, .12), steel_mat, .01, a)
        if rr.random() < .42:
            q = rr.uniform(.14, .22)
            _lathe(mb, [(0, -Lp/2), (q*.9, -Lp/2), (q, -Lp/2 + .05), (q, Lp/2 - .06), (q*.86, Lp/2), (0, Lp/2 + .03)], 'kit_radome', 20, T(*(c + n*.16)))
            for s in (-1, 1):
                _lathe(mb, [(q, s*Lp*.36 - .03), (q + .012, s*Lp*.36 - .03), (q + .012, s*Lp*.36 + .03), (q, s*Lp*.36 + .03)], steel_mat, 20, T(*(c + n*.16)))
        else:
            pw, pd = rr.choice([.3, .38, .46]), .16
            M = T(*c) @ R(a) @ R(rr.uniform(1, 5), 'y')
            b = .045
            poly = [(-.02, -pw/2), (pd - b, -pw/2), (pd - b*.3, -pw/2 + b*.35), (pd, -pw/2 + b), (pd, pw/2 - b), (pd - b*.3, pw/2 - b*.35), (pd - b, pw/2), (-.02, pw/2)]
            sub = MB('pan')
            sub.prism(poly, -Lp/2, Lp/2, 'kit_radome', bottom=True)
            for z in (-Lp/2 - .02, Lp/2):
                sub.prism(np.array(poly)*.97, z, z + .02, 'plastic_white', bottom=True)
            for e in np.linspace(-.6, .6, 5)*pw/2:
                sub.cyl((pd*.4, e, -Lp/2 - .09), (pd*.4, e, -Lp/2 - .01), .016, 'metal_dark', 6)
            _copies(mb, sub, [M])
            for e in (-.1, 0., .1):
                q0 = (M @ _v(pd*.4, e, -Lp/2 - .08, 1))[:3]
                mb.tube([q0, q0 - _v(0, 0, rr.uniform(.2, .4)), _p(a, R0*1.05, zc - Lp/2 - rr.uniform(.2, .9)), _p(a, R0*.9, zc - Lp/2 - 1.2)], .011, 'rubber_black', 5, bend=.15)
        if rr.random() < .7:                                                     # remote radio unit with fins
            M = T(*(c - n*.34 - _v(0, 0, Lp*rr.uniform(.05, .3)))) @ R(a)
            mb.box((-.1, -.16, -.25), (.05, .16, .25), 'metal_white', .015, M)
            _copies(mb, MB('fin').box((-.13, -.004, -.22), (-.1, .004, .22), 'metal_grey'), [M @ T(0, y, 0) for y in np.linspace(-.14, .14, 9)])
    for i in range(drums):                                                       # microwave drums with radome, yoke and struts
        z = h*(.28 + .42*(i + .5)/max(drums, 1)) + rr.uniform(-.5, .5)
        a = rr.uniform(0, 360)
        q = rr.choice([.3, .42, .55])
        so = rad(z) + .35 + q*.4
        M = T(*_p(a, so, z)) @ R(a) @ R(90, 'y')
        dp = q*.95
        _lathe(mb, [(0, -dp*.45), (q*.45, -dp*.45), (q, -dp*.12), (q, dp*.5), (q*1.03, dp*.5), (q*1.03, dp*.56), (q*.6, dp*.64), (0, dp*.67)], 'kit_radome', 28, M)
        _lathe(mb, [(q*1.0, dp*.1), (q*1.035, dp*.1), (q*1.035, dp*.16), (q, dp*.16)], steel_mat, 28, M)
        mb.cyl(_p(a, rad(z)*.7, z), _p(a, so - dp*.4, z), .05, steel_mat, 8)
        mb.cyl(_p(a, rad(z)*.8, z - .6), _p(a, rad(z)*.8 + .2, z + .6), .045, steel_mat, 8)
        mb.cyl(_p(a, rad(z)*.8, z - .5), _p(a, so - dp*.3, z - q*.5), .02, steel_mat, 6)
        mb.tube([_p(a, so - dp*.45, z), _p(a, so - dp*.45 - .12, z - .3), _p(a, rad(z), z - .7), _p(a, rad(z)*.95, z - 1.6)], .014, 'rubber_black', 5, bend=.1)
    for k in range(3):                                                           # whips, lightning rod, beacon
        p = leg(k, h)
        L = rr.uniform(1.2, 3.0)
        mb.cyl(p, p + _v(0, 0, .5), .03, steel_mat, 8)
        mb.cyl(p + _v(0, 0, .5), p + _v(0, 0, .5 + L), .016, 'kit_radome', 6, r2=.008)
    mb.cyl(top, top + _v(0, 0, 2.2), .02, steel_mat, 6, r2=.004)
    _lathe(mb, [(.07, 0), (.07, .1), (.1, .12), (.1, .26), (.04, .34), (0, .35)], 'paint_red', 14, T(.16, .1, h + .03))
    mb.box((w*.5, -.35, .3), (w*.5 + .4, .35, 1.3), 'metal_grey', .02)                             # equipment cabinet at the foot
    _door(mb, _bf((w*.5, -.35, .3), (w*.5 + .4, .35, 1.3), 'X')[0], .06, .08, .58, .84, 'metal_grey')


@kind
def whips(mb, rr, n=4, h=4.5, spread=1.4):
    mb.cyl((-spread/2 - .2, 0, .55), (spread/2 + .2, 0, .55), .035, GALV, 8)
    for s in (-1, 1):
        x = s*(spread/2)
        mb.cyl((x, 0, 0), (x, 0, 1.1), .035, GALV, 8)
        mb.cyl((x, 0, .9), (x, .6, 0), .02, GALV, 6)
        mb.cbox((x, .2, .05), (.45, .95, .1), 'concrete_dirty', .02)
    for k in range(n):
        x = -spread/2 - .1 + (spread + .2)*k/max(1, n - 1)
        L = h*rr.uniform(.55, 1.0)
        tx, ty = rr.normal(0, .02, 2)*L
        mb.cyl((x, -.06, .3), (x, -.06, .95), .026, GALV, 8)
        mb.cyl((x, -.06, .95), (x + tx, -.06 + ty, .95 + L), .018, rr.choice(['kit_radome', 'metal_black']), 6, r2=.006)
        if rr.random() < .5:
            _lathe(mb, [(.04, 0), (.045, .25), (.02, .3)], 'kit_radome', 10, T(x, -.06, .95))
        mb.tube([(x, -.06, .34), (x, -.1, .16), (x + .1, .1, .03), (0, .7, .02)], .01, 'rubber_black', 5, bend=.08)


@kind
def sat_dish(mb, rr, r=.9, elev=38):
    zc = r*1.15 + .25
    mb.box((-r*.6, -r*.6, 0), (r*.6, r*.6, .06), GALV, .01)
    for x in (-1, 1):
        for y in (-1, 1):
            mb.cbox((x*r*.45, y*r*.45, .11), (.38, .19, .1), 'concrete_clean', .012, rr.uniform(-4, 4))
            mb.cyl((x*r*.5, y*r*.5, .05), (0, 0, zc*.62), .02, GALV, 6)
    mb.cyl((0, 0, 0), (0, 0, zc - r*.2), .06, GALV, 12)
    M = T(0, 0, zc) @ R(90 - elev, 'x')                                          # +Z of M looks toward -Y, up by elev
    dep = r*.32
    t = np.linspace(0, 1, 7)
    front = [(r*q, dep*q*q) for q in t]
    _lathe(mb, [(a, b - .025) for a, b in front] + [(r + .015, dep - .01), (r + .015, dep + .012)] + [(a, b) for a, b in front][::-1], 'plastic_white', 40, M)
    for k in range(8):                                                           # back ribs
        P = [(M @ _v(*_q(k*45, r*q), dep*q*q - .045, 1))[:3] for q in t[1:]]
        mb.tube(P, .016, GALV, 5, bend=.02)
    f = (M @ _v(0, 0, r*1.02, 1))[:3]
    for k in range(3):
        mb.cyl((M @ _v(*_q(k*120 + 90, r*.97), dep, 1))[:3], f, .013, GALV, 6)
    _lathe(mb, [(0, -.1), (.07, -.1), (.07, .02), (.035, .05), (.035, .18), (.06, .2), (0, .2)], 'metal_grey', 14, M @ T(0, 0, r*1.02))
    mb.tube([f, (M @ _v(0, r*.5, r*.55, 1))[:3], (M @ _v(0, r*.98, dep + .02, 1))[:3], (0, .1, zc*.5), (0, .12, .04), (.6, r, .02)], .01, 'rubber_black', 5, bend=.1)
    mb.box((-.12, -.1, zc - r*.36), (.12, .16, zc - r*.02), GALV, .015)


@kind
def tv_aerial(mb, rr, h=3.2):
    mb.cyl((0, 0, 0), (0, 0, h), .022, GALV, 8)
    for k in range(3):
        mb.cyl(_p(k*120, .7, .02), (0, 0, h*.4), .008, GALV, 5)
    for z, L in ((h - .1, 1.7), (h*.72, 1.1)):
        a = rr.uniform(0, 180)
        mb.cyl(_p(a, -L/2, z), _p(a, L/2, z), .013, 'metal_alu', 6)
        for k, q in enumerate(np.linspace(-L/2, L/2, 9)):
            e = .62 - .035*k
            mb.cyl(_p(a, q, z) - _p(a + 90, e/2), _p(a, q, z) + _p(a + 90, e/2), .006, 'metal_alu', 5)


# ================================================================ air conditioning
@kind
def rtu(mb, rr, w=2.2, d=4.6, h=1.6, fans=2, mat_case='metal_white', mat_trim=GALV):
    rot = []
    X, Y, zc = w/2, d/2, .3
    mb.box((-X + .05, -Y + .05, 0), (X - .05, Y - .05, zc), 'metal_galv_dirty', .01)                                           # curb
    mb.box((-X - .25, -Y - .25, -.01), (X + .25, Y + .25, .035), 'roof_membrane_grey', .015)
    mb.box((-X - .03, -Y - .03, zc), (X + .03, Y + .03, zc + .13), mat_trim, .012)                   # base rail with fork slots
    for y in (-.5, .5):
        for s in (-1, 1):
            mb.box((s*(X + .032) - .004, y - .13, zc + .03), (s*(X + .032) + .004, y + .13, zc + .1), DARK)
    z0 = zc + .13
    yc = Y - d*.42                                                               # condenser section behind yc
    mb.box((-X + .05, -Y + .05, z0), (X - .05, Y - .05, h - .03), DARK)
    for s in 'xXyY':
        F, lu, lv = _bf((-X, -Y, z0), (X, Y, h), s)
        if s in 'xX':
            a, b = (0, d*.42) if s == 'x' else (d*.58, d)                        # 'x' runs from +Y to -Y
            _louvre(mb, (F @ T(a + .06, .08, -.015), b - a - .12, lv - .2), int((lv - .2)/.06), 'metal_louvre_dark', .05, .006, 32, back_d=.04, broken=.01)
            _frame_rect(mb, (F @ T(a, 0, 0), b - a, lv), .07, mat_case, .012, back=.05)
            c0, c1 = (b, lu) if s == 'x' else (0, a)
            m = max(2, int(round((c1 - c0)/.85)))
            _panels(mb, (F @ T(c0, 0, -.03), c1 - c0, lv), m, 1, mat_case, th=.035, drop=.12, mat2='metal_galv')
            for k in range(m):
                _handle(mb, F @ T(c0, 0, .005), (k + .88)*(c1 - c0)/m, lv*.5)
            _placard(mb, F @ T(0, 0, .01), c0 + .12, lv*.65, .2, .14, rr.choice(['paint_yellow', 'plastic_white', 'paint_red']))
        else:
            _panels(mb, (F @ T(0, 0, -.03), lu, lv), 2, 1, mat_case, th=.035)
    _panels(mb, _bf((-X - .02, -Y - .02, 0), (X + .02, yc, h - .01), 'Z'), 1, max(2, int((yc + Y)/.9)), mat_case, th=.03, drop=.1, mat2='metal_galv')
    _panels(mb, _bf((-X - .02, yc, 0), (X + .02, Y + .02, h - .01), 'Z'), 1, fans, mat_case, th=.022)
    for y in np.linspace(-Y, yc, max(2, int((yc + Y)/.9)) + 1):
        mb.box((-X - .025, y - .02, h + .012), (X + .025, y + .02, h + .05), mat_case, .008)                                     # standing seams
    r = min(w*.38, (Y - yc)/fans*.42)
    for k in range(fans):
        _add_fan(mb, rot, rr, (0, yc + (Y - yc)*(k + .5)/fans, h + .006), r, .16, 5, None, True, mat_trim, chord=.55)
    hd = .62                                                                     # fresh-air hood with mesh filters on the -Y end
    zt, zb = h - .08, h*.45
    for s in (-1, 1):
        V = [(s*(X - .12), -Y, zb), (s*(X - .12), -Y, zt), (s*(X - .12), -Y - hd, zt - .28), (s*(X - .12), -Y - hd, zb + .1)]
        V2 = [(x - s*.02, y, z) for x, y, z in V]
        q = [0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]
        mb.add(V, q[::-1], mat_case)
        mb.add(V2, q, mat_case)
    W_ = X - .12
    F, lu, lv = _face((-W_, -Y - hd, zt - .28), (2*W_, 0, 0), (0, hd, .28))
    mb.box((-.03, -.03, 0), (lu + .03, lv, .02), mat_case, .004, F)
    mb.box((-W_, -Y - hd - .01, zt - .4), (W_, -Y - hd + .01, zt - .27), mat_case)
    _louvre(mb, _face((-W_ + .02, -Y - hd, zb + .1), (2*W_ - .04, 0, 0), (0, 0, zt - .5 - zb)), 9, 'metal_galv_dirty', .09, .008, 40, back_d=.12)
    _pipe(mb, [(X + .02, -Y*.2, z0 + .3), (X + .22, -Y*.2, z0 + .3), (X + .22, -Y*.2, .08), (X + .22, Y + .5, .08)], .03, 'paint_yellow', 8)         # gas line
    _valve(mb, (X + .22, -Y*.2, z0 + .05), (0, 0, 1), .028, up=(1, 0, 0))
    _pipe(mb, [(X + .02, Y*.1, z0 + .1), (X + .12, Y*.1, z0 + .1), (X + .12, Y*.1, zc*.5), (X + .6, Y*.1, .03)], .022, 'plastic_white', 8)               # condensate
    F, lu, lv = _bf((-X, -Y, z0), (X, Y, h), 'x')
    mb.box((lu*.46, lv*.35, .0), (lu*.46 + .3, lv*.35 + .42, .16), 'metal_grey', .012, F)                                         # disconnect
    mb.tube([(F @ _v(lu*.46 + .15, v, .08, 1))[:3] for v in (lv*.35, -z0 + .03)] + [(F @ _v(lu*.46 - .8, -z0 + .03, .5, 1))[:3]], .02, 'metal_dark', 6, bend=.06)
    for sx in (-1, 1):
        for y in (-Y*.85, Y*.85):
            mb.cyl((sx*(X + .03), y, zc + .07), (sx*(X + .09), y, zc + .07), .035, 'metal_dark', 8)
    return rot


@kind
def condenser(mb, rr, w=.95, h=1.0, mat_case='metal_white'):
    rot = []
    X = w/2
    mb.box((-X - .12, -X - .12, -.02), (X + .12, X + .12, .09), 'concrete_dirty', .02)
    mb.box((-X, -X, .09), (X, X, .18), mat_case, .015)
    mb.box((-X + .07, -X + .07, .18), (X - .07, X - .07, h - .1), DARK)
    for s in 'xXyY':
        _louvre(mb, (_bf((-X, -X, .18), (X, X, h - .12), s)[0] @ T(.06, 0, -.01), w - .12, h - .3), int((h - .3)/.055), mat_case, .035, .005, 38,
                back=False, broken=.015)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.cbox((sx*(X - .04), sy*(X - .04), h/2 + .03), (.09, .09, h - .24), mat_case, .02)
    mb.box((-X - .01, -X - .01, h - .13), (X + .01, X + .01, h), mat_case, .025)
    _add_fan(mb, rot, rr, (0, 0, h - .012), X*.8, .07, 4, None, True, 'metal_dark', 'metal_grey', struts=False, chord=.62)
    _pipe(mb, [(X, .1, .3), (X + .16, .1, .3), (X + .16, .1, .05), (X + .16, 1.1, .05)], .03, 'rubber_black', 8)
    _pipe(mb, [(X, .22, .26), (X + .1, .22, .26), (X + .1, .22, .04), (X + .1, 1.1, .04)], .012, 'metal_rust', 6)
    mb.box((X, -.2, .4), (X + .07, .04, .72), 'metal_grey', .01)
    return rot


@kind
def split_unit(mb, rr, w=.95, d=.38, h=.75, mat_case='metal_white'):
    X, Y = w/2, d/2
    for s in (-1, 1):
        mb.box((s*X*.6 - .035, -Y - .06, 0), (s*X*.6 + .035, Y + .06, .1), 'rubber_black', .012)
    z = .1
    mb.box((-X, -Y, z), (X, Y, z + h), mat_case, .02)
    r = min(h*.43, w*.34)
    c = _v(-X + r + .07, -Y, z + h/2)
    F = T(*c) @ R(90, 'x')
    _lathe(mb, [(r + .03, 0), (r + .03, .018), (r, .018), (r - .01, -.0)], mat_case, 28, F)
    _lathe(mb, [(r, .002), (0, .002)], DARK, 28, F)
    b = MB('bl')
    b.box((.04, -.07, 0), (r*.9, .07, .006), 'metal_grey', 0, R(16, 'x'))
    _copies(mb, b, [F @ T(0, 0, .006) @ R(k*120 + 20) for k in range(3)])
    for k in range(1, 7):
        _torus(mb, (0, 0, 0), r*k/6, .0045, 'metal_dark', 24, 4, F @ T(0, 0, .024))
    for k in range(4):
        mb.cyl((F @ _v(*_q(k*45, -r), .02, 1))[:3], (F @ _v(*_q(k*45, r), .02, 1))[:3], .004, 'metal_dark', 4)
    _louvre(mb, _bf((-X, -Y, z + .05), (X, Y, z + h - .05), 'x'), 12, 'metal_louvre_dark', .02, .004, 40, back_d=-.002)
    G, _, _ = _bf((-X, -Y, z), (X, Y, z + h), 'X')
    mb.box((.06, .1, 0), (d - .06, h*.6, .05), mat_case, .012, G)
    _pipe(mb, [(X + .05, 0, z + .22), (X + .16, 0, z + .2), (X + .16, 0, .04), (X + .16, .9, .04)], .022, 'rubber_black', 8)


@kind
def window_ac(mb, rr, w=.66, d=.55, h=.42, mat_case=None):
    mt = mat_case or ['metal_white', 'stucco_cream', 'metal_grey'][rr.integers(0, 3)]
    M = R(rr.uniform(1.5, 4), 'x') @ T(0, 0, .02)
    X = w/2
    mb.box((-X, -d, 0), (X, .06, h), mt, .015, M)
    F = M @ _bf((-X, -d, 0), (X, 0, h), 'y')[0]
    _frame_rect(mb, (F, w, h), .035, mt, .012, back=.01)
    _louvre(mb, (F @ T(.04, .04, .01), w - .08, h - .08), 14, 'metal_louvre_dark', .02, .004, 35, back_d=.006, broken=.03)
    for s in 'xX':
        G = M @ _bf((-X, -d, 0), (X, 0, h), s)[0]
        u = .06 if s == 'X' else d - .06 - d*.45
        _louvre(mb, (G @ T(u, h*.28, .006), d*.45, h*.5), 8, mt, .02, .004, 40, back_d=.004, broken=0)
    mb.box((-X - .18, -.02, 0), (-X, .0, h + .03), 'plastic_white', 0, M)                           # accordion filler panels
    mb.box((X, -.02, 0), (X + .18, .0, h + .03), 'plastic_white', 0, M)
    for s in (-1, 1):                                                            # support bracket
        mb.beam((s*X*.7, .04, -.01), (s*X*.7, -d*.8, -.02), .03, .03, 'metal_dark')
        mb.beam((s*X*.7, .04, -.42), (s*X*.7, -d*.75, -.03), .022, .022, 'metal_dark')
    if rr.random() < .4:
        mb.box((-X*.9, -d*.95, h), (X*.6, -.05, h + .02), 'kit_board', .003, M @ R(rr.uniform(-6, 6)))


@kind
def ac_pad(mb, rr, w=2.4, d=2.4):
    for y in np.linspace(-d/2 + .1, d/2 - .1, max(2, int(d/.8))):
        mb.box((-w/2 + rr.uniform(-.06, .06), y - .09, 0), (w/2 + rr.uniform(-.06, .06), y + .09, .16), 'kit_board', .015)
    for x in (-w*.36, w*.36):
        mb.ibeam((x, -d/2, .24), (x, d/2, .24), .12, .16, 'metal_rust', .012)


# ================================================================ roof openings and vents
def _curb(mb, w, d, h=.3, mat='metal_galv_dirty'):
    mb.box((-w/2 - .22, -d/2 - .22, -.01), (w/2 + .22, d/2 + .22, .03), 'roof_tar', .012)
    mb.box((-w/2, -d/2, 0), (w/2, d/2, h), mat, .012)
    mb.box((-w/2 - .035, -d/2 - .035, h - .06), (w/2 + .035, d/2 + .035, h), mat, .01)


def _glazed(mb, quad, nu, nv, mat_bar, rr, bar=.05):
    """Glazed plane with glazing bars; quad = 4 corners CCW from outside (may be a trapezoid or triangle)."""
    A, B, C, D = (np.asarray(p, float) for p in quad)
    n = _unit(np.cross(B - A, D - A))
    P = lambda u, v: (A*(1-u) + B*u)*(1 - v) + (D*(1-u) + C*u)*v
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = i/nu, (i+1)/nu, j/nv, (j+1)/nv
            o = n*rr.uniform(0, .004)
            mb.quad(P(u0, v0) + o, P(u1, v0) + o, P(u1, v1) + o, P(u0, v1) + o, 'glass_skylight')
    for i in range(nu + 1):
        a, b = P(i/nu, 0), P(i/nu, 1)
        if np.linalg.norm(b - a) > .05:
            mb.beam(a + n*.012, b + n*.012, bar, .035, mat_bar, up=n, bevel=.005)
    for j in range(nv + 1):
        a, b = P(0, j/nv), P(1, j/nv)
        if np.linalg.norm(b - a) > .05:
            mb.beam(a + n*.008, b + n*.008, bar*.8, .03, mat_bar, up=n)


@kind
def skylight_ridge(mb, rr, w=2.2, d=4.5, h=.95, mat_bar='metal_galv_dirty'):
    _curb(mb, w, d, .35)
    z, X, Y, nv = .37, w/2, d/2, max(3, int(d/.6))
    _glazed(mb, [(X, -Y, z), (X, Y, z), (0, Y, h), (0, -Y, h)], nv, 2, mat_bar, rr)
    _glazed(mb, [(-X, Y, z), (-X, -Y, z), (0, -Y, h), (0, Y, h)], nv, 2, mat_bar, rr)
    for s in (-1, 1):
        V = [(-X, s*Y, z), (X, s*Y, z), (0, s*Y, h)]
        mb.add(V, [0, 1, 2] if s < 0 else [2, 1, 0], 'glass_skylight')
        for p, q in ((V[0], V[2]), (V[1], V[2]), (V[0], V[1]), ((0, s*Y, z), V[2])):
            mb.beam(np.array(p) + (0, s*.015, 0), np.array(q) + (0, s*.015, 0), .06, .05, mat_bar, up=(0, s, 0))
    mb.cyl((0, -Y - .04, h + .02), (0, Y + .04, h + .02), .05, mat_bar, 10)
    for y in np.linspace(-Y*.6, Y*.6, 2):
        _lathe(mb, [(.07, 0), (.07, .14), (.14, .14), (.14, .17), (0, .24)], mat_bar, 12, T(0, y, h + .03))


@kind
def skylight_pyramid(mb, rr, w=2.0, d=None, h=.9, mat_bar='metal_alu'):
    d = d or w
    _curb(mb, w, d, .32)
    X, Y, z = w/2, d/2, .34
    c = [(-X, -Y, z), (X, -Y, z), (X, Y, z), (-X, Y, z)]
    e = .04
    t = [(-e, -e, h), (e, -e, h), (e, e, h), (-e, e, h)]
    for k in range(4):
        _glazed(mb, [c[k], c[(k+1) % 4], t[(k+1) % 4], t[k]], 2, 2, mat_bar, rr, .045)
    _lathe(mb, [(.09, 0), (.09, .03), (0, .06)], mat_bar, 10, T(0, 0, h))


@kind
def hatch(mb, rr, w=1.0, d=1.2, open=False, mat='metal_galv_dirty'):
    _curb(mb, w, d, .32, mat)
    M = T(0, d/2, .33) @ R(-68 if open else 0, 'x') @ T(0, -d/2, 0)
    mb.box((-w/2 - .05, -d/2 - .05, 0), (w/2 + .05, d/2 + .05, .07), mat, .02, M)
    for x in (-w*.2, w*.2):
        mb.box((x - .02, -d/2, .07), (x + .02, d/2, .09), mat, .006, M)
        mb.cyl((x - .08, d/2 + .05, .35), (x + .08, d/2 + .05, .35), .02, 'metal_dark', 6)
    _handle(mb, M @ T(0, 0, .07), 0, -d*.38, .2, vert=False)
    if open:
        mb.box((-w/2 + .06, -d/2 + .06, .30), (w/2 - .06, d/2 - .06, .325), DARK)
        mb.cyl((w/2 - .05, 0, .3), (M @ _v(w/2 - .05, 0, 0, 1))[:3], .012, GALV, 6)
    for s in (-1, 1):
        mb.cyl((s*w*.3, -d/2 - .08, .0), (s*w*.3, -d/2 - .08, 1.15), .02, 'paint_yellow', 8)


@kind
def vent_goose(mb, rr, r=.16, h=1.0, mat=GALV):
    _lathe(mb, [(r*2.6, 0), (r*2.6, .02), (r*1.15, .1), (r*1.15, .16), (r, .16)], 'metal_galv_dirty', 18)
    b = r*2.0
    P = [(0, 0, 0), (0, 0, h)] + [(0, -b + b*math.cos(a), h + b*math.sin(a)) for a in np.linspace(.3, math.pi, 9)] + [(0, -2*b, h - r*1.2)]
    mb.tube(P, r, mat, 18, bend=.01)
    for k in (1, 4, 7):
        p, q = np.array(P[k]), np.array(P[k+1])
        m = _facing(p, q - p)
        _lathe(mb, [(r, -.018), (r*1.06, -.018), (r*1.06, .018), (r, .018)], mat, 18, m)
    e = np.array(P[-1])
    _lathe(mb, [(0, -.004), (r*.95, -.004)], DARK, 16, T(*e))
    _lathe(mb, [(r*1.0, -.01), (r*1.12, -.01), (r*1.12, .04), (r, .04)], mat, 18, T(*e))


@kind
def vent_mushroom(mb, rr, r=.35, h=.7, mat=GALV):
    mb.box((-r*1.0, -r*1.0, -.01), (r*1.0, r*1.0, .22), 'metal_galv_dirty', .015)
    mb.box((-r*1.5, -r*1.5, -.01), (r*1.5, r*1.5, .025), 'roof_tar', .01)
    _lathe(mb, [(r*.75, .2), (r*.62, .3), (r*.62, h*.7)], mat, 24)
    for k in range(6):
        mb.cyl(_p(k*60, r*.66, h*.5), _p(k*60, r*.9, h*.74), .01, mat, 5)
    _lathe(mb, [(0, h*.62), (r*1.22, h*.60), (r*1.28, h*.60), (r*1.3, h*.68), (r*1.1, h*.83), (r*.65, h*.95), (0, h)], mat, 28)
    _torus(mb, (0, 0, h*.62), r*1.29, .012, mat, 28, 5)
    bolts(mb, [_p(k*60, r*.9, h*.89) for k in range(6)], (0, 0, 1), .012, 'metal_dark')


@kind
def vent_pipe(mb, rr, r=.06, h=.9, mat='metal_rust_dark'):
    _lathe(mb, [(r*3.2, 0), (r*3.2, .012), (r*1.5, .06), (r*1.2, .22), (r, .24)], 'roof_tar', 14)
    e = _v(rr.normal(0, .02), rr.normal(0, .02), h)
    mb.cyl((0, 0, 0), e, r, mat, 14, caps=False)
    _lathe(mb, [(r, -.05), (r*1.18, -.05), (r*1.18, 0), (r*.8, 0), (r*.8, -.1)], mat, 14, T(*e))
    _lathe(mb, [(r*.8, -.09), (0, -.09)], DARK, 14, T(*e))


@kind
def turbine(mb, rr, r=.28, h=.8, mat='metal_alu'):
    """Wind-driven turbine ventilator; the head is a spinning rotor."""
    _lathe(mb, [(r*1.7, 0), (r*1.7, .02), (r*.9, .12), (r*.75, .16), (r*.75, h*.45)], GALV, 20)
    key = ('turb', r)
    if key not in _CACHE:
        b = MB('turb')
        H = r*1.3
        v = MB('vane')
        t = np.linspace(-1.1, 1.1, 8)
        c, z = r*np.cos(t)*1.05 + r*.12, H/2 + H/2*np.sin(t)/math.sin(1.1)
        tw = .22
        V = np.vstack([np.stack([c, 0*c, z], 1), np.stack([c*math.cos(tw)*.94, c*math.sin(tw)*.94, z], 1)])
        i = np.arange(7)
        f = np.stack([i, i + 8, i + 9, i + 1], 1)
        v.add(V, f, mat, smooth=True)
        v.add(V - _v(.004, 0, 0), f[:, ::-1], mat, smooth=True)
        _copies(b, v, [R(k*360/24) for k in range(24)])
        _lathe(b, [(0, H - .01), (r*.62, H - .01), (r*.62, H + .02), (r*.2, H + .06), (0, H + .07)], mat, 20)
        _lathe(b, [(r*.7, -.02), (r*.72, .03), (r*.6, .03)], mat, 20)
        _lathe(b, [(r*.5, 0), (r*.5, H)], DARK, 12)
        _CACHE[key] = b.mesh('KR_turbine')
    return [Part(_CACHE[key], T(0, 0, h*.45 + .03), (48, 3))]


@kind
def stack(mb, rr, r=.42, h=2.6, n=3, mat=GALV):
    gap = r*2.75
    L = gap*(n - 1) + r*3.2
    mb.box((-L/2, -r*1.5, -.01), (L/2, r*1.5, .28), 'concrete_dirty', .025)
    mb.box((-L/2 - .05, -r*1.5 - .05, .24), (L/2 + .05, r*1.5 + .05, .3), 'metal_galv_dirty', .01)
    for k in range(n):
        x = (k - (n - 1)/2)*gap
        H = h*rr.uniform(.96, 1.04)
        M = T(x, 0, .3)
        z = 0
        _lathe(mb, [(r*1.35, 0), (r*1.35, .03), (r*1.08, .12), (r, .12)], mat, 28, M)
        nc = max(2, int(H/.9))
        for q in range(nc):
            _lathe(mb, [(r, z), (r + .002*q, z + H/nc)], mat, 28, M)
            z += H/nc
            _lathe(mb, [(r, z - .03), (r + .03, z - .03), (r + .03, z + .03), (r, z + .03)], mat, 28, M)
        _lathe(mb, [(r + .03, z - .02), (r + .07, z - .02), (r + .07, z + .02), (r - .03, z + .02), (r - .05, z - .5)], mat, 28, M)
        _lathe(mb, [(r - .04, z - .45), (0, z - .45)], DARK, 24, M)
        for a in range(4):
            mb.cyl((M @ _v(*_q(a*90 + 45, r*.97), z - .1, 1))[:3], (M @ _v(*_q(a*90 + 45, r*1.0), z + r*.75, 1))[:3], .016, mat, 6)
        _lathe(mb, [(0, z + r*.62), (r*1.32, z + r*.62), (r*1.35, z + r*.64), (r*1.3, z + r*.72), (r*.5, z + r*1.0), (0, z + r*1.08)], mat, 28, M)
    for z in (h*.45, h*.82):
        mb.beam((-L/2 + r*.6, r + .06, z), (L/2 - r*.6, r + .06, z), .06, .06, 'metal_rust')
        mb.beam((-L/2 + r*.6, -r - .06, z), (L/2 - r*.6, -r - .06, z), .06, .06, 'metal_rust')
    for s in (-1, 1):
        mb.beam((s*(L/2 - r*.7), r + .06, .28), (s*(L/2 - r*.7), r + .06, h*.85), .06, .06, 'metal_rust')
        mb.cyl((s*(L/2 - r*.7), r + .06, h*.8), (s*(L/2 - r*.5), r + 1.2, .02), .022, 'metal_rust', 6)


@kind
def exhaust_hood(mb, rr, w=1.3, d=1.5, h=1.5, mat=GALV):
    """Kitchen exhaust: curb, duct riser, centrifugal housing with bird-screened slanted discharge and motor."""
    _curb(mb, w*.8, d*.8, .3)
    mb.box((-w*.34, -d*.34, .3), (w*.34, d*.34, h*.55), mat, .012)
    for z in (.42, h*.5):
        mb.box((-w*.38, -d*.38, z), (w*.38, d*.38, z + .035), mat, .005)
    z0, z1 = h*.55, h
    P = [(d*.5, z0), (d*.5, z1 - .25), (d*.3, z1), (-d*.18, z1), (-d*.62, z0 + (z1 - z0)*.55), (-d*.62, z0 + .03), (-d*.5, z0)]
    sub = MB('hd')
    sub.prism([(y, z) for y, z in P], -w/2, w/2, mat, bottom=True)
    M = np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    _copies(mb, sub, [M])
    A, B = _v(-w/2 + .06, -d*.62, z0 + (z1 - z0)*.55), _v(-w/2 + .06, -d*.18, z1)
    f = _face(A + (B - A)*.06, (w - .12, 0, 0), (B - A)*.88)
    _louvre(mb, (f[0] @ T(0, 0, .03), f[1], f[2]), 7, mat, .06, .006, 60, back_d=.02)
    _frame_rect(mb, f, .04, mat, .05, back=.0)
    mb.cyl((w/2, d*.1, z0 + .28), (w/2 + .34, d*.1, z0 + .28), .13, 'metal_dark', 14)
    mb.box((w/2, -d*.1, z0 + .05), (w/2 + .14, d*.3, z0 + .16), 'metal_dark', .01)
    mb.tube([(w/2 + .2, d*.1, z0 + .2), (w/2 + .25, d*.2, .4), (w/2 + .25, d*.5, .03), (w/2 + .2, d*1.0, .02)], .014, 'rubber_black', 5, bend=.1)
    for s in (-1, 1):                                                            # grease streak tray
        mb.box((s*w*.42 - .03, -d*.42, .0), (s*w*.42 + .03, d*.42, .06), 'metal_rust_dark', .005)


@kind
def hvac_duct_stub(mb, rr, w=.9, h=1.2, mat=GALV):
    """Roof-penetrating duct with a 90 degree hooded outlet toward -Y."""
    _curb(mb, w + .1, w + .1, .25)
    mb.box((-w/2, -w/2, .25), (w/2, w/2, h), mat, .01)
    mb.box((-w/2 - .02, -w/2 - .5, h - w*.75), (w/2 + .02, -w/2 + .01, h), mat, .01)
    for z in (.4, h - w*.85):
        mb.box((-w/2 - .035, -w/2 - .035, z), (w/2 + .035, w/2 + .035, z + .05), mat, .004)
    _louvre(mb, (_bf((-w/2, -w/2 - .5, h - w*.75), (w/2, 0, h), 'y')[0] @ T(.05, .05, .04), w - .1, w*.75 - .1), 8, mat, .07, .006, 40, back_d=.03)
    _frame_rect(mb, _bf((-w/2 - .02, -w/2 - .5, h - w*.75), (w/2 + .02, 0, h), 'y'), .045, mat, .06, back=.0)


@kind
def elec_box(mb, rr, w=.7, h=1.2, mat='metal_grey'):
    for s in (-1, 1):
        mb.beam((s*w*.4, .06, 0), (s*w*.4, .06, h + .25), .05, .05, GALV)
        mb.cbox((s*w*.4, .06, .01), (.16, .16, .02), GALV)
    for z in (.45, h):
        mb.beam((-w*.55, .02, z), (w*.55, .02, z), .042, .042, GALV)
    mb.box((-w/2, -.24, .35), (w/2, 0, h + .12), mat, .015)
    _door(mb, _bf((-w/2, -.24, .35), (w/2, 0, h + .12), 'y')[0], .05, .05, w - .1, h - .33, mat)
    _placard(mb, _bf((-w/2, -.24, .35), (w/2, 0, h + .12), 'y')[0] @ T(0, 0, .052), w*.35, h*.5, .18, .16)
    for k in range(4):
        x = -w*.32 + k*w*.21
        mb.tube([(x, -.12, .36), (x, -.12, .05 + k*.02), (x + rr.uniform(-.2, .2), .9 + k*.1, .03)], .018, GALV, 6, bend=.1)


# ================================================================ bulkhead
@kind
def bulkhead(mb, rr, w=3.2, d=4.2, h=2.9, mat_wall='brick_tan', mat_cap='limestone', mat_roof='roof_silver', door_mat='metal_grey'):
    X, Y = w/2, d/2
    dw, dh = 1.0, 2.1
    mb.box((-X, -Y, -.02), (-dw/2 - .08, Y, h), mat_wall, 0)
    mb.box((dw/2 + .08, -Y, -.02), (X, Y, h), mat_wall, 0)
    mb.box((-dw/2 - .08, -Y, dh + .1), (dw/2 + .08, Y, h), mat_wall, 0)
    mb.box((-dw/2 - .08, -Y + .5, -.02), (dw/2 + .08, Y, dh + .1), mat_wall, 0)
    mb.box((-dw/2 - .2, -Y - .03, dh + .1), (dw/2 + .2, -Y + .1, dh + .3), mat_cap, .015)                                           # lintel
    mb.box((-dw/2 - .15, -Y - .18, -.01), (dw/2 + .15, -Y + .2, .12), 'concrete_dirty', .02)                                       # sill step
    F, lu, lv = _face((-dw/2 - .08, -Y + .1, .12), (dw + .16, 0, 0), (0, 0, dh - .02))
    _frame_rect(mb, (F, lu, lv), .07, 'metal_dark', .03, back=.06)
    aj = rr.uniform(0, 14)
    G = F @ T(.08, .0, 0) @ R(-aj, 'y')
    mb.box((0, .0, -.04), (dw, dh - .1, .012), door_mat, .006, G)
    for v in (.35, 1.25):
        _frame_rect(mb, (G @ T(.14, v, .012), dw - .28, .65), .02, door_mat, .008, back=0)
    _handle(mb, G @ T(0, 0, .012), dw - .12, 1.0)
    mb.box((dw*.2, dh - .25, .012), (dw*.8, dh - .18, .07), 'metal_dark', .005, G)                                                  # closer
    f = _face((-X, -Y, h), (w, 0, 0), (0, d, 0))
    mb.box((-X + .2, -Y + .2, h), (X - .2, Y - .2, h + .05), mat_roof, .01)
    n = 0
    for a, b in (((-X, -Y), (X, -Y)), ((X, -Y), (X, Y)), ((X, Y), (-X, Y)), ((-X, Y), (-X, -Y))):                                       # parapet + coping
        a, b = np.array(a), np.array(b)
        L = np.linalg.norm(b - a)
        u = (b - a)/L
        ang = math.degrees(math.atan2(u[1], u[0]))
        M = T(*a, h) @ R(ang)
        mb.box((0, 0, 0), (L, .2, .22), mat_wall, 0, M)
        m = max(2, int(L/.9))
        for k in range(m):
            mb.box((L*k/m + (0 if k else -.05) + .004, -.05, .22), (L*(k+1)/m + (.05 if k == m-1 else 0) - .004, .25, .31 + rr.uniform(-.004, .006)), mat_cap, .012, M)
    mb.box((-X - .04, -Y - .04, -.01), (X + .04, -Y + .0, .0), 'roof_tar')
    for s in 'xXY':                                                              # membrane turn-up flashing with clamping bar
        F, lu, lv = _bf((-X, -Y, 0), (X, Y, .3), s)
        mb.box((0, 0, 0), (lu, .28 + rr.uniform(0, .05), .015), 'roof_tar', 0, F)
        mb.box((0, .27, .0), (lu, .30, .022), GALV, 0, F)
    F, lu, lv = _bf((-X, -Y, 0), (X, Y, h), 'x')
    _frame_rect(mb, (F @ T(lu*.3, 1.3, 0), .9, .8), .07, 'metal_dark', .03, back=0)
    _louvre(mb, (F @ T(lu*.3 + .07, 1.37, .03), .76, .66), 7, 'metal_louvre_dark', .06, .008, 42, back_d=.025)
    lx = dw/2 + .42                                                              # lamp in a wire cage on a conduit
    mb.tube([(lx, -Y - .02, .3), (lx, -Y - .02, 2.3)], .014, GALV, 6)
    mb.cbox((lx, -Y - .04, 2.36), (.14, .08, .14), 'metal_dark', .01)
    mb.tube([(lx, -Y - .04, 2.4), (lx, -Y - .3, 2.5), (lx, -Y - .32, 2.4)], .016, 'metal_dark', 6, bend=.08)
    _lathe(mb, [(.17, 0), (.165, .02), (.06, .1), (0, .12)], 'metal_dark', 16, T(lx, -Y - .32, 2.36))
    _lathe(mb, [(0, -.1), (.04, -.09), (.055, -.04), (.05, .02)], 'plastic_white', 10, T(lx, -Y - .32, 2.36))
    _pipe(mb, [(X + .07, Y - .3, h - .05), (X + .07, Y - .3, .12), (X + .35, Y - .3, .08)], .05, GALV, 10)                                    # downspout
    mb.box((X - .02, Y - .42, h - .16), (X + .16, Y - .18, h + .02), GALV, .01)


# ================================================================ loose junk
@kind
def pallet(mb, rr, n=1):
    for k in range(n):
        M = T(rr.uniform(-.05, .05)*(k > 0), rr.uniform(-.05, .05)*(k > 0), k*.145) @ R(rr.uniform(-5, 5)*(k > 0))
        for y in (-.45, 0, .45):
            for x in (-.53, 0, .53):
                mb.box((x - .07, y - .05, .02), (x + .07, y + .05, .1), 'kit_board', .004, M)
            mb.box((-.6, y - .05, 0), (.6, y + .05, .02), 'kit_board', 0, M)
        for i, x in enumerate(np.linspace(-.55, .55, 8)):
            if rr.random() > .06:
                mb.box((x - .048, -.5 + rr.uniform(-.01, .01), .1), (x + .048, .5, .122), 'kit_board', .003, M @ R(rr.normal(0, .5)))


def _bucket(mb, M, rr, mat, r=.15, h=.36):
    sub = MB('bk', )
    _lathe(sub, [(0, .0), (r*.86, 0), (r, h*.9), (r*1.07, h*.9), (r*1.07, h), (r*.97, h), (r*.84, .03), (0, .03)], mat, 18)
    sub.tube([_p(0, r*1.05, h*.9), _p(60, r*1.3, h*.55), _p(120, r*1.3, h*.55), _p(180, r*1.05, h*.9)], .004, GALV, 5, bend=.08)
    _copies(mb, sub, [M])


@kind
def bucket_junk(mb, rr):
    for k in range(4):
        p = rr.uniform(-.7, .7, 2)
        M = T(*p, 0) @ R(rr.uniform(0, 360))
        if rr.random() < .35:
            M = M @ T(0, 0, .15) @ R(90, 'x')
        _bucket(mb, M, rr, rr.choice(['plastic_white', 'plastic_white', 'metal_rust', 'paint_blue', 'metal_black']), rr.choice([.13, .15, .17]))
    mb.cyl((.5, .8, 0), (-.5, .95, .05), .06, 'metal_rust', 12)
    for k in range(3):
        a = rr.uniform(0, 360)
        mb.tube([_p(a, .9, .03), _p(a + 40, .3, .05), _p(a + 170, .8, .03)], .016, rr.choice(['metal_rust', 'metal_dark', 'plastic_white']), 6, bend=.02)
    mb.box((-.9, -.5, .0), (-.1, .0, .03), 'kit_board', .004, R(rr.uniform(0, 50)))
    _blob(mb, (.75, -.45, .14), (.28, .24, .2), 'metal_black', rr, 10, .13, -.14)
    for k in range(5):
        p = rr.uniform(-.9, .9, 2)
        mb.cbox((*p, .035), (.2, .1, .065), rr.choice(['brick_red', 'brick_tan', 'concrete_dirty']), .005, rr.uniform(0, 180))


@kind
def plank_pile(mb, rr, l=3.2, n=14):
    for x in (-l*.32, l*.32):
        mb.box((x - .05, -.5, 0), (x + .05, .5, .08), 'kit_board', .006)
    z = .08
    while n > 0:
        m = min(n, int(rr.integers(3, 6)))
        y = -.45
        for k in range(m):
            q = rr.choice([.14, .19, .24])
            L = l*rr.uniform(.6, 1.05)
            mb.box((-L/2, y, z), (L/2, y + q, z + .04), 'kit_board', .004, T(rr.normal(0, .12), 0, 0) @ R(rr.normal(0, 1.2)))
            y += q + rr.uniform(.005, .05)
        z += .042
        n -= m
    for k in range(3):
        mb.tube([(-l*.55 + k*.1, .62 + k*.07, .03), (l*.5 - k*.3, .6 + k*.09, .03)], .025, 'metal_rust', 8)


@kind
def tarp(mb, rr, w=2.2, d=3.0, h=.7, mat='kit_tarp_blue'):
    """Tarp thrown over a stack, weighed down with bricks and rope."""
    ph = rr.uniform(0, 6.28, 8)
    X, Y = w/2, d/2
    def fn(u, v):
        x, y = (u - .5)*(w + 1.4), (v - .5)*(d + 1.4)
        sx, sy = np.maximum(np.abs(x) - X*.8, 0), np.maximum(np.abs(y) - Y*.84, 0)
        e = np.hypot(sx, sy)
        bump = h*(.86 + .16*np.sin(x*2.2 + ph[0])*np.sin(y*1.7 + ph[1]))
        z = bump*(1 - np.clip(e/.42, 0, 1)**2*(3 - 2*np.clip(e/.42, 0, 1)))
        a = np.arctan2(y, x)
        fold = (.05*np.sin(a*17 + ph[2]) + .035*np.sin(a*29 + ph[3]))*np.clip(e/.25, 0, 1)
        fine = .012*np.sin(x*9 + y*5 + ph[4]) + .012*np.sin(y*11 - x*4 + ph[5]) + .006*np.sin(x*23 + ph[6])*np.sin(y*19 + ph[7])
        k = 1 - .42*np.clip(e/.5, 0, 1)*(e > 0)
        z = np.maximum(z + fold*.9 + fine, .012 + .02*(1 + np.sin(a*21 + ph[3]))*np.clip(e, 0, .6))
        dx = np.sign(x)*-sx*(1 - k)*.9 + np.cos(a)*fold*1.2
        dy = np.sign(y)*-sy*(1 - k)*.9 + np.sin(a)*fold*1.2
        return np.stack([dx, dy, z], 1)
    W_, D_ = w + 1.4, d + 1.4
    mb.grid((-W_/2, -D_/2, 0), (W_, 0, 0), (0, D_, 0), 56, 68, mat, fn)
    for k in range(9):
        a = k*40 + rr.uniform(-9, 9)
        c = _v(math.cos(math.radians(a))*(X + .2), math.sin(math.radians(a))*(Y + .22), .08)
        mb.cbox(c, (.2, .1, .07), rr.choice(['brick_red', 'concrete_dirty', 'brick_tan']), .006, rr.uniform(0, 180))
    for y in (-d*.22, d*.2):
        mb.tube([(-X - .35, y, .05), (-X*.82, y, h*.98), (0, y + .05, h*1.08), (X*.82, y, h*.98), (X + .35, y, .05)], .011, 'plastic_white', 5, bend=.25)


@kind
def gas_bottle(mb, rr, n=3):
    for k in range(n):
        r, h = (.15, 1.35) if rr.random() < .5 else (.17, .75)
        M = T((k - (n-1)/2)*.36, rr.uniform(-.04, .04), 0) @ R(rr.uniform(0, 360))
        mt = rr.choice(['paint_red', 'metal_galv', 'paint_blue', 'metal_green', 'metal_rust'])
        _lathe(mb, [(0, 0), (r*.95, 0), (r, .03), (r, h*.82), (r*.86, h*.9), (r*.45, h*.96), (.03, h*.97)], mt, 20, M)
        _lathe(mb, [(r*.5, h*.95), (r*.62, h*.95), (r*.62, h*1.1), (r*.5, h*1.1)], mt, 16, M, a0=20, a1=340)
        mb.cyl((M @ _v(0, 0, h*.95, 1))[:3], (M @ _v(0, 0, h*1.06, 1))[:3], .022, 'metal_dark', 8)
    L = n*.36 + .1
    mb.tube([(-L/2, .2, .55), (-L/2, -.2, .55), (L/2, -.2, .55), (L/2, .2, .55)], .008, GALV, 5, bend=.1)
    for s in (-1, 1):
        mb.beam((s*L/2, .24, 0), (s*L/2, .24, 1.3), .05, .05, 'metal_rust')
    mb.beam((-L/2, .24, .6), (L/2, .24, .6), .05, .05, 'metal_rust')


@kind
def crates(mb, rr, n=4):
    z = [0, 0]
    for k in range(n):
        q = rr.choice([.42, .5, .6])
        i = int(z[1] < z[0])
        M = T(i*.68 - .34 + rr.normal(0, .02), rr.normal(0, .05), z[i]) @ R(rr.normal(0, 6))
        if rr.random() < .5:                                                     # slatted wood crate
            mb.box((-.27, -.22, .01), (.27, .22, q - .03), DARK, 0, M)
            for v in np.arange(.03, q - .06, .1):
                for a, b in (((-.3, -.25), (.3, -.23)), ((-.3, .23), (.3, .25)), ((-.3, -.23), (-.28, .23)), ((.28, -.23), (.3, .23))):
                    mb.box((*a, v), (*b, v + .08), 'kit_board', .002, M)
            for y in np.linspace(-.2, .2, 5):
                mb.box((-.3, y - .042, q - .03), (.3, y + .042, q - .01), 'kit_board', .002, M)
        else:
            mt = rr.choice(['kit_cardboard', 'paint_blue', 'metal_grey', 'kit_cardboard'])
            mb.box((-.3, -.24, 0), (.3, .24, q - .01), mt, .008, M)
            mb.box((-.302, -.03, 0), (.302, .03, q - .006), 'stucco_cream' if mt == 'kit_cardboard' else mt, 0, M)
        z[i] += q


@kind
def sandbags(mb, rr, n=9):
    for k in range(n):
        lay = 0 if k < n*.6 else 1
        x = (k if not lay else k - n*.6 + .5)*.5 - n*.6*.25
        sub = MB('sb')
        _blob(sub, (0, 0, .07), (.27, .17, .09), rr.choice(['kit_cardboard', 'stucco_grey', 'plastic_white']), rr, 10, .06, -.07)
        _copies(mb, sub, [T(x, rr.normal(0, .04), lay*.14) @ R(rr.normal(0, 9))])


@kind
def cable_spool(mb, rr, r=.45):
    M = R(90, 'x') if rr.random() < .5 else np.eye(4)
    M = (T(0, r*.45, r) @ M) if M[1, 1] < .5 else M
    for z in (0, r*.85):
        _lathe(mb, [(0, z), (r, z), (r, z + .035), (0, z + .035)], 'kit_board', 28, M)
    _lathe(mb, [(r*.62, .035), (r*.66, r*.4), (r*.6, r*.85)], 'rubber_black', 24, M)
    for k in range(9):
        _torus(mb, (0, 0, 0), r*.64, .02, 'rubber_black', 24, 5, M @ T(0, 0, .07 + k*(r*.78/9)))


@kind
def bird_spikes(mb, rr, l=2.0):
    mb.box((-l/2, -.02, 0), (l/2, .02, .006), 'plastic_white')
    sub = MB('sp')
    sub.cyl((0, 0, 0), (0, 0, .13), .0025, 'metal_alu', 4, caps=False, r2=.001)
    _copies(mb, sub, [T(x, 0, .004) @ R(a, 'x') @ R(rr.uniform(-9, 9), 'y') for x in np.arange(-l/2 + .02, l/2, .045) for a in (-38, 0, 38)])


# ================================================================ runs (world coordinates)
_N = [0]


def _emit(mb, coll, name):
    _N[0] += 1
    return mb.obj(f'KR_{name}_{_N[0]}', coll)


def _legs(P):
    """Straight legs of a polyline: (start, end, unit direction, length)."""
    for a, b in zip(P[:-1], P[1:]):
        L = np.linalg.norm(b - a)
        if L > 1e-4:
            yield a, b, (b - a)/L, L


def _sides(P):
    """Horizontal unit vector to the right of each leg (vertical legs borrow their neighbour's)."""
    S = [np.cross(d, (0, 0, 1.)) if abs(d[2]) < .95 else None for _, _, d, _ in _legs(P)]
    good = next((s for s in S if s is not None), _v(1, 0, 0))
    out = []
    for s in S:
        good = _unit(s) if s is not None else good
        out.append(good)
    return out


def _offset(P, off, dz=0.):
    """Parallel copy of a polyline shifted sideways with mitred corners."""
    S = _sides(P)
    out = []
    for k in range(len(P)):
        a, b = S[max(k - 1, 0)], S[min(k, len(S) - 1)]
        m = a + b
        q = m @ a
        out.append(P[k] + (m/q if abs(q) > .2 else b)*off + _v(0, 0, dz))
    return np.array(out)


def duct_run(coll, pts, w=.7, h=.5, seed=0, floor=None, mat=GALV):
    """Rectangular sheet-metal duct along a centre line: flanged joints, stiffened faces, radius elbows, legs, end collars."""
    mb, rr = MB(f'duct{seed}'), rng(f'duct{seed}')
    P = np.asarray(pts, float)
    legs = list(_legs(P))
    S = [_sides(P)[0]]                                                           # section X axis per leg, carried round each bend without twist
    for (_, _, d0, _), (_, _, d1, _) in zip(legs[:-1], legs[1:]):
        ax, c = np.cross(d0, d1), float(d0 @ d1)
        S.append(S[-1] + np.cross(ax, S[-1]) + np.cross(ax, np.cross(ax, S[-1]))/(1 + c) if c > -.99 else S[-1])
    cut = []                                                                     # how much of each leg the elbows eat
    for k in range(len(P)):
        if 0 < k < len(P) - 1:
            flat = abs(S[k-1] @ legs[k][2]) > .5
            cut.append(min((w if flat else h)*.5 + .16, legs[k-1][3]*.45, legs[k][3]*.45))
        else:
            cut.append(0.)

    def frm(p, d, s):
        m = np.eye(4)
        m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = s, np.cross(d, s), d, p
        return m

    def flange(m, t=.02, e=.035, z=0.):
        for lo, hi in (((-w/2 - e, h/2), (w/2 + e, h/2 + e)), ((-w/2 - e, -h/2 - e), (w/2 + e, -h/2)), ((-w/2 - e, -h/2), (-w/2, h/2)), ((w/2, -h/2), (w/2 + e, h/2))):
            mb.box((*lo, z - t), (*hi, z + t), mat, 0, m)

    for k, (a, b, d, L) in enumerate(legs):
        p0, L2 = a + d*cut[k], L - cut[k] - cut[k+1]
        n = max(1, int(round(L2/1.2)))
        q = L2/n
        for i in range(n):
            m = frm(p0 + d*q*i, d, S[k])
            j = rr.uniform(-.003, .003)
            mb.box((-w/2 + j, -h/2 + j, 0), (w/2 - j, h/2 - j, q), mat, 0, m, skip='zZ')
            for sgn in (-1, 1):                                                  # cross-broken stiffener creases and a pressed rib
                mb.box((-w/2 + .02, sgn*h/2 - .006, q*.5 - .012), (w/2 - .02, sgn*h/2 + .006, q*.5 + .012), mat, 0, m)
                mb.box((sgn*w/2 - .006, -h/2 + .02, q*.5 - .012), (sgn*w/2 + .006, h/2 - .02, q*.5 + .012), mat, 0, m)
            flange(m)
            if rr.random() < .16 and q > .7:                                     # access door / repair patch
                mb.box((-w*.28, h/2 if m[2, 1] > 0 else -h/2 - .012, q*.2), (w*.28, h/2 + .012 if m[2, 1] > 0 else -h/2, q*.75), 'metal_galv_dirty', 0, m)
        flange(frm(p0 + d*L2, d, S[k]))
        if floor is not None and abs(d[2]) < .3:
            lat = _unit(np.cross(d, (0, 0, 1.)))
            hw, hh = (w/2, h/2) if abs(S[k][2]) < .5 else (h/2, w/2)
            for t in np.arange(.6, L2, 2.4):
                c = p0 + d*t
                zb = c[2] - hh
                if zb - floor < .05:
                    continue
                for s in (-1, 1):
                    e = c + lat*s*(hw + .06)
                    mb.angle(_v(e[0], e[1], floor), _v(e[0], e[1], zb + hh), .05, 'metal_galv_dirty', .006, up=d)
                    mb.cbox((e[0], e[1], floor + .03), (.3, .3, .06), 'rubber_black' if rr.random() < .5 else 'concrete_dirty', .01)
                mb.beam(_v(*(c - lat*(hw + .12))[:2], zb - .025), _v(*(c + lat*(hw + .12))[:2], zb - .025), .05, .05, 'metal_galv_dirty')
    for k in range(1, len(P) - 1):                                               # radius elbows as swept rectangles
        d0, d1 = legs[k-1][2], legs[k][2]
        A, B = P[k] - d0*cut[k], P[k] + d1*cut[k]
        ns = 7
        secs = []
        for t in np.linspace(0, 1, ns):
            c = (1 - t)**2*A + 2*t*(1 - t)*P[k] + t*t*B
            d = _unit((1 - t)*(P[k] - A) + t*(B - P[k]))
            s = _unit(S[k-1]*(1 - t) + S[k]*t)
            s = _unit(s - d*(s @ d))
            m = frm(c, d, s)
            secs.append(np.array([[x, y, 0, 1] for x, y in ((-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2))]) @ m.T)
        V = np.array(secs)[..., :3].reshape(-1, 3)
        F = [[i*4 + j, i*4 + (j+1) % 4, (i+1)*4 + (j+1) % 4, (i+1)*4 + j] for i in range(ns - 1) for j in range(4)]
        arc = np.linalg.norm(B - A)/(ns - 1)
        per = np.cumsum([0, w, h, w, h])                                         # unrolled sheet, so the zinc grain follows the bend
        uv = [[[per[j], i*arc], [per[j+1], i*arc], [per[j+1], (i+1)*arc], [per[j], (i+1)*arc]] for i in range(ns - 1) for j in range(4)]
        mb.add(V, F, mat, np.array(uv))
    for k, (p, d) in enumerate(((P[0], -legs[0][2]), (P[-1], legs[-1][2]))):     # open ends get a collar and a dark plug
        m = frm(p, d if k else -d, S[0] if k == 0 else S[-1])
        s = 1 if k else -1
        C = np.array([[x, y, s*-.04, 1] for x, y in ((-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2))]) @ m.T
        mb.quad(*(C[:, :3] if k else C[::-1, :3]), DARK)
    return _emit(mb, coll, 'duct')


def pipe_run(coll, pts, r=.08, n=2, seed=0, gap=None, floor=None, mat=GALV, valves=True, insul=False):
    mb, rr = MB(f'pipe{seed}'), rng(f'pipe{seed}')
    P = np.asarray(pts, float)
    g = gap or r*3.4
    for k in range(n):
        q = r*(1 if k == 0 else rr.choice([1, .8, .62]))
        Q = _offset(P, (k - (n - 1)/2)*g, q - r)
        ins = insul and rr.random() < .8
        _pipe(mb, Q, q, 'kit_insul' if ins else mat, 14 if r > .05 else 10, insul=ins)
        L = max(_legs(Q), key=lambda e: e[3])
        if valves and L[3] > 1.6 and (k == 0 or rr.random() < .5):
            c = L[0] + L[2]*L[3]*rr.uniform(.25, .75)
            up = (0, 0, 1) if abs(L[2][2]) < .8 else tuple(_sides(Q)[0])
            _valve(mb, c, L[2], q, 'metal_dark', rr.choice(['paint_red', 'paint_blue', 'metal_rust']), up)
        for e in (0, -1):                                                        # capped or flanged ends
            d = _unit(Q[1] - Q[0]) if e == 0 else _unit(Q[-1] - Q[-2])
            _flange(mb, Q[e], d, q*.9, mat, max(.012, q*.12), 14, 6)
    if floor is not None:
        S = _sides(P)
        for k, (a, b, d, L) in enumerate(_legs(P)):
            if abs(d[2]) > .3:
                continue
            W_ = (n - 1)*g/2 + r*1.6 + .08
            for t in np.arange(min(.5, L*.3), L, 1.8):
                c = a + d*t
                zb = c[2] - r
                z = floor
                u, v = c - S[k]*W_, c + S[k]*W_
                if zb - z > .32:                                                 # tall trestle support
                    for e in (u, v):
                        mb.beam(_v(e[0], e[1], z), _v(e[0], e[1], zb), .045, .045, 'metal_galv_dirty', up=(0, 1, 0))
                        mb.cbox((e[0], e[1], z + .015), (.2, .2, .03), 'rubber_black')
                    mb.beam(_v(*u[:2], zb - .025), _v(*v[:2], zb - .025), .05, .05, 'metal_galv_dirty')
                elif zb - z > .02:
                    mb.beam(_v(*u[:2], (z + zb)/2), _v(*v[:2], (z + zb)/2), .14, max(.02, zb - z), rr.choice(['kit_board', 'rubber_black']), bevel=.008)
                for i in range(n):                                               # strap over each pipe
                    e = c + S[k]*(i - (n - 1)/2)*g
                    _torus(mb, (0, 0, 0), r*1.02, .008, 'metal_dark', 12, 4, _facing(e, d))
    return _emit(mb, coll, 'pipes')


def cable_run(coll, pts, r=.016, n=5, seed=0, tray=False, spread=.25):
    mb, rr = MB(f'cab{seed}'), rng(f'cab{seed}')
    P = np.asarray(pts, float)
    D = []
    for a, b, d, L in _legs(P):
        m = max(1, int(L/.7))
        D += [a + (b - a)*i/m for i in range(m)]
    D = np.array(D + [P[-1]])
    lift = .09 if tray else 0.
    for k in range(n):
        q = r*rr.choice([.7, 1., 1.3])
        o = (k - (n - 1)/2)*spread/max(1, n - 1)*(.8 if tray else 1)
        Q = _offset(D, o, lift + q)
        if not tray:
            S = _sides(D)
            w = np.cumsum(rr.normal(0, .045, len(D)))
            w -= np.linspace(0, w[-1], len(D))
            Q = Q + np.array([S[min(i, len(S)-1)] for i in range(len(D))])*w[:, None] + np.c_[np.zeros((len(D), 2)), rr.uniform(0, .012, len(D))]
        mb.tube(Q, q, rr.choice(['rubber_black', 'rubber_black', 'metal_dark', 'metal_grey']), 6, bend=.2)
    S = _sides(P)
    for k, (a, b, d, L) in enumerate(_legs(P)):
        if tray:
            for s in (-1, 1):
                mb.beam(a + S[k]*s*spread*.6 + _v(0, 0, .1), b + S[k]*s*spread*.6 + _v(0, 0, .1), .012, .08, GALV, up=(0, 0, 1) if abs(d[2]) < .9 else S[k])
            for t in np.arange(.15, L, .3):
                c = a + d*t + _v(0, 0, .075)
                mb.beam(c - S[k]*spread*.6, c + S[k]*spread*.6, .03, .015, GALV, up=(0, 0, 1) if abs(d[2]) < .9 else d)
        if abs(d[2]) < .3:
            for t in np.arange(.4, L, 1.6 if tray else 2.2):
                c = a + d*t
                mb.cbox((c[0], c[1], c[2] + .03), (.14, spread*1.5, .06), 'rubber_black' if tray else 'kit_board', .006, math.degrees(math.atan2(d[1], d[0])))
    return _emit(mb, coll, 'cables')


def railing(coll, pts, h=1.05, seed=0, closed=False, bars=0, dp=1.5, toe=True, mat=GALV, r=.024):
    mb = MB(f'rail{seed}')
    _rail(mb, pts, h, mat, r, dp, 1, toe, closed, bars)
    return _emit(mb, coll, 'railing')


def ladder(coll, p0, p1, cage=False, out=(0, -1, 0), seed=0, mat=GALV, ext=0.9):
    mb = MB(f'lad{seed}')
    _ladder(mb, p0, p1, out, mat, cage=cage, ext=ext)
    return _emit(mb, coll, 'ladder')


def truss(coll, p0, p1, h=1.2, seed=0, mat='metal_rust', w=.16, mb=None):
    """Pratt truss of double angles with gusset plates. p0,p1 = ends of the top chord."""
    own = mb is None
    mb = mb or MB(f'truss{seed}')
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    L = np.linalg.norm(p1 - p0)
    d, dn = (p1 - p0)/L, _v(0, 0, -h)
    s = _unit(np.cross(d, (0, 0, 1)))
    n = max(2, int(round(L/(h*1.05))))
    n += n % 2
    t = [p0 + d*L*k/n for k in range(n + 1)]
    for e in (-1, 1):
        o = s*e*.014
        mb.angle(p0 + o, p1 + o, w*.7, mat, .014, up=s*e)
        mb.angle(p0 + dn + o, p1 + dn + o, w*.7, mat, .014, up=s*e)
    for k, p in enumerate(t):
        mb.angle(p + s*.02, p + dn + s*.02, w*.5, mat, .01, up=s)
        for q in (p, p + dn):
            F, _, _ = _face(q - d*.17 - _v(0, 0, .15), d*.34, _v(0, 0, .30))
            mb.box((0, 0, -.007), (.34, .30, .007), mat, 0, F)
            bolts(mb, [(F @ _v(x, y, .007, 1))[:3] for x in (.06, .28) for y in (.06, .24)], F[:3, 2], .017, mat)
        if k < n:
            a, b = (p, t[k+1] + dn) if k < n/2 else (p + dn, t[k+1])
            mb.angle(a - s*.02, b - s*.02, w*.5, mat, .01, up=s)
    return _emit(mb, coll, 'truss') if own else mb


def steel_grid(coll, origin, nx, ny, dx, dy, h, seed=0, beam=.32, joists=2, brace=True, missing=0., plates=.15, mat='metal_rust', joist_mat=None, foot=True):
    """Open I-beam dunnage: columns on plinths, two-way beams, joists, plan and wall bracing, a few loose deck gratings."""
    mb, rr = MB(f'grid{seed}'), rng(f'grid{seed}')
    ox, oy, oz = origin
    O = T(ox, oy, oz)
    zb = h - beam/2
    b2 = MB(f'g{seed}')
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = i*dx, j*dy
            z0 = _foot(b2, (x, y, 0), mat, .5) if foot else 0
            b2.ibeam((x, y, z0), (x, y, h - beam), beam*.75, beam*.75, mat, .022, up=(0, 1, 0))
            b2.box((x - beam*.55, y - beam*.55, h - beam - .025), (x + beam*.55, y + beam*.55, h - beam), mat)
            bolts(b2, [(x + a*beam*.4, y + b*beam*.4, h + .0) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .02, mat)
    for j in range(ny + 1):
        b2.ibeam((-.25, j*dy, zb), (nx*dx + .25, j*dy, zb), beam*.62, beam, mat, .024)
    for i in range(nx + 1):
        for j in range(ny):
            b2.ibeam((i*dx, j*dy + .02, zb), (i*dx, (j+1)*dy - .02, zb), beam*.6, beam*.98, mat, .022)
    for i in range(nx):
        for j in range(ny):
            for k in range(joists):
                if rr.random() < missing:
                    continue
                x = (i + (k + 1)/(joists + 1))*dx
                b2.ibeam((x, j*dy + .03, h - beam*.36), (x, (j+1)*dy - .03, h - beam*.36), beam*.42, beam*.62, joist_mat or mat, .016)
                for e, s in ((j*dy + .03, 1), ((j+1)*dy - .03, -1)):             # clip angles
                    b2.box((x - .05, e, h - beam*.6), (x + .05, e + s*.1, h - beam*.12), mat)
            if brace and rr.random() < .55:
                z = h - beam - .05
                b2.angle((i*dx + .1, j*dy + .1, z), ((i+1)*dx - .1, (j+1)*dy - .1, z), .08, mat, .01)
                b2.angle(((i+1)*dx - .1, j*dy + .1, z - .02), (i*dx + .1, (j+1)*dy - .1, z - .02), .08, mat, .01)
            if rr.random() < plates:                                             # bar grating left lying on the steel
                a, c = i*dx + rr.uniform(.1, .5), j*dy + rr.uniform(.1, .6)
                gx, gy = min(dx*.6, 1.6), min(dy*.4, 1.0)
                _copies(b2, MB('gb').box((0, 0, .01), (.008, gy, .045), mat), [T(a + u, c, h) for u in np.arange(0, gx, .05)])
                for v in (0, gy/2, gy):
                    b2.box((a, c + v - .006, h + .01), (a + gx, c + v + .006, h + .05), mat)
    if brace and h > 1.6:
        top = h - beam - .06
        for i in range(nx):
            for j, s in ((0, -1), (ny, 1)):
                if rr.random() < .7:
                    y = j*dy + s*beam*.42
                    A, B = _v(i*dx + .1, y, .45), _v((i+1)*dx - .1, y, .45)
                    A, B = (A, B) if s < 0 else (B, A)
                    _xbrace(b2, A, B, B*_v(1, 1, 0) + _v(0, 0, top), A*_v(1, 1, 0) + _v(0, 0, top), .085, mat)
        for j in range(ny):
            for i, s in ((0, -1), (nx, 1)):
                if rr.random() < .7:
                    x = i*dx + s*beam*.42
                    A, B = _v(x, j*dy + .1, .45), _v(x, (j+1)*dy - .1, .45)
                    A, B = (B, A) if s < 0 else (A, B)
                    _xbrace(b2, A, B, B*_v(1, 1, 0) + _v(0, 0, top), A*_v(1, 1, 0) + _v(0, 0, top), .085, mat)
    _copies(mb, b2, [O])
    mb.b = [(V, F, m_, uv, (rd + rng(k).random()) % 1 if k % 7 == 0 else rd, sm) for k, (V, F, m_, uv, rd, sm) in enumerate(mb.b)]
    return _emit(mb, coll, 'steelgrid')


def trestle(coll, w, d, h, seed=0, matrix=None, tiers=None, mat='metal_rust', cs=.34, bays=None):
    """Dense riveted lattice trestle: built-up laced columns, X-braced tiers, struts, plan bracing. Top of steel at z=h."""
    mb, rr = MB(f'tres{seed}'), rng(f'tres{seed}')
    tiers = tiers or max(1, int(round(h/3.0)))
    nx, ny = bays or (max(1, int(round(w/3.2))), max(1, int(round(d/3.2))))
    X = np.linspace(-w/2 + cs/2, w/2 - cs/2, nx + 1)
    Y = np.linspace(-d/2 + cs/2, d/2 - cs/2, ny + 1)
    Z = np.linspace(.1, h - .3, tiers + 1)
    on = [(x, y) for i, x in enumerate(X) for j, y in enumerate(Y) if i in (0, nx) or j in (0, ny)]
    q = cs/2
    for x, y in on:                                                              # laced box columns: 4 angles + zig-zag flats
        _foot(mb, (x, y, 0), mat, cs*1.5, .1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for a, b in (((0, 0), (-sx*.09, -sy*.012)), ((0, 0), (-sx*.012, -sy*.09))):
                    mb.box((x + sx*q, y + sy*q, .1), (x + sx*q + b[0], y + sy*q + b[1], h - .3), mat)
        nz = int((h - .4)/(cs*.95))
        zz = np.linspace(.2, h - .4, nz + 1)
        for k in range(nz):
            e = 1 if k % 2 else -1
            for s in (-1, 1):
                mb.beam((x - q*e, y + s*q, zz[k]), (x + q*e, y + s*q, zz[k+1]), .05, .008, mat, up=(0, s, 0))
                mb.beam((x + s*q, y - q*e, zz[k]), (x + s*q, y + q*e, zz[k+1]), .05, .008, mat, up=(s, 0, 0))
        for z in Z[1:-1]:
            mb.box((x - q - .02, y - q - .02, z - .12), (x + q + .02, y + q + .02, z + .12), mat)
        mb.box((x - q - .05, y - q - .05, h - .32), (x + q + .05, y + q + .05, h - .28), mat)
    def wall(A, B, n):
        x = _unit(B - A)
        A, B = A + x*q, B - x*q
        for z0, z1 in zip(Z[:-1], Z[1:]):
            u0, u1 = _v(0, 0, z0 + .06), _v(0, 0, z1 - .06)
            for o in (-q*.95, q*.95):
                _xbrace(mb, A + n*o + u0, B + n*o + u0, B + n*o + u1, A + n*o + u1, .07, mat, n=n)
                mb.angle(A + n*o + _v(0, 0, z1), B + n*o + _v(0, 0, z1), .085, mat, .01, up=n)
                if rr.random() < .5:
                    m = (A + B)/2 + n*o
                    mb.angle(m + _v(0, 0, (z0 + z1)/2), m + _v(0, 0, z1), .05, mat, .008, up=n)
            L = np.linalg.norm(B - A)
            k = max(2, int(L/.45))
            for i in range(k):                                                   # lacing between the two strut angles
                a, b = A + x*L*i/k, A + x*L*(i + 1)/k
                e = 1 if i % 2 else -1
                mb.beam(a + n*q*.95*e + _v(0, 0, z1 + .01), b - n*q*.95*e + _v(0, 0, z1 + .01), .045, .008, mat)
    for j, n in ((0, -1), (ny, 1)):
        for i in range(nx):
            A, B = _v(X[i], Y[j], 0), _v(X[i+1], Y[j], 0)
            wall(*((A, B) if n < 0 else (B, A)), _v(0, n, 0))
    for i, n in ((0, -1), (nx, 1)):
        for j in range(ny):
            A, B = _v(X[i], Y[j], 0), _v(X[i], Y[j+1], 0)
            wall(*((B, A) if n < 0 else (A, B)), _v(n, 0, 0))
    for z in Z[1:]:                                                              # plan and cross-frame bracing
        for j in range(ny):
            mb.angle((X[0], Y[j], z), (X[-1], Y[j+1], z), .07, mat, .01)
            mb.angle((X[-1], Y[j], z - .02), (X[0], Y[j+1], z - .02), .07, mat, .01)
    for y in Y[1:-1]:
        for z0, z1 in zip(Z[:-1], Z[1:]):
            mb.angle((X[0] + q, y, z0), (X[-1] - q, y, z1), .07, mat, .01)
            mb.angle((X[-1] - q, y + .02, z0), (X[0] + q, y + .02, z1), .07, mat, .01)
    for x in (X[0], X[-1]):
        mb.ibeam((x, -d/2 - .1, h - .14), (x, d/2 + .1, h - .14), .22, .28, mat, .02)
    for y in np.linspace(-d/2 + q, d/2 - q, max(3, int(d/1.3))):
        mb.ibeam((-w/2 - .1, y, h - .13), (w/2 + .1, y, h - .13), .16, .24, mat, .016)
    _N[0] += 1
    return mb.obj(f'KR_trestle_{_N[0]}', coll, matrix)


def parapet_cap(coll, pts, w=.35, h=.9, mat_wall='brick_tan', mat_cap='limestone', seed=0, closed=False, cap_h=.12, over=.05, flashing=True):
    """Parapet wall with individual coping stones, drip joints, membrane turn-up, clamp bar and scuppers. Inside = left of travel direction."""
    mb, rr = MB(f'par{seed}'), rng(f'par{seed}')
    P = np.asarray(pts, float)
    if closed:
        P = np.vstack([P, P[:1], P[1:2]])                                        # wrap so that corner mitres are right
    I_, O_ = _offset(P, -w/2), _offset(P, w/2)
    Ic, Oc = _offset(P, -w/2 - over), _offset(P, w/2 + over)
    fl = _offset(P, -w/2 - .012)
    n = len(P) - (2 if closed else 1)
    if closed:                                                                   # first vertex takes the mitre of its wrapped twin
        for A in (I_, O_, Ic, Oc, fl):
            A[0] = A[n]
    up = _v(0, 0, 1)

    def hexa(a, b, c, d, z0, z1, mat, rnd=None, caps=True):                      # a,b outer; c,d inner; CCW from above a-b-c-d
        V = np.array([a + up*z0, b + up*z0, c + up*z0, d + up*z0, a + up*z1, b + up*z1, c + up*z1, d + up*z1])
        mb.add(V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]], mat, None, rnd)

    for k in range(n):
        L = np.linalg.norm(P[k+1] - P[k])
        if L < .02:
            continue
        hexa(O_[k], O_[k+1], I_[k+1], I_[k], -.05, h, mat_wall)
        m = max(1, int(round(L/1.1)))
        ts = np.linspace(0, 1, m + 1)
        g = .005/L
        for i in range(m):
            a, b = ts[i] + (g if i else 0), ts[i+1] - (g if i < m - 1 else 0)
            lp = lambda A, t: A[k] + (A[k+1] - A[k])*t
            dz = rr.uniform(-.004, .006)
            rn = rr.random()
            o = _unit(O_[k] - I_[k])*rr.uniform(-.006, .006)
            e = .015
            hexa(lp(Oc, a) + o, lp(Oc, b) + o, lp(Ic, b) + o, lp(Ic, a) + o, h + .004, h + cap_h - e + dz, mat_cap, rn)
            q = e/(w/2 + over)
            qa = lambda t: (lp(Oc, t)*(1 - q/2) + lp(Ic, t)*q/2 + o, lp(Ic, t)*(1 - q/2) + lp(Oc, t)*q/2 + o)
            (oa, ia), (ob, ib) = qa(a), qa(b)                                    # weathered top arris
            z0, z1 = h + cap_h - e + dz, h + cap_h + dz
            V = np.array([lp(Oc, a) + o + up*z0, lp(Oc, b) + o + up*z0, lp(Ic, b) + o + up*z0, lp(Ic, a) + o + up*z0, oa + up*z1, ob + up*z1, ib + up*z1, ia + up*z1])
            mb.add(V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], mat_cap, None, rn)
        if flashing:
            hf = min(.32, h*.6)
            m = max(1, int(L/2.2))
            for i in range(m):
                a, b = i/m, (i + 1)/m
                lp = lambda A, t: A[k] + (A[k+1] - A[k])*t
                hexa(lp(I_, a), lp(I_, b), lp(fl, b), lp(fl, a), -.01, hf + rr.uniform(-.03, .05), 'roof_tar')
                hexa(lp(I_, a), lp(I_, b), lp(fl, b)*1.0 + (lp(fl, b) - lp(I_, b))*.7, lp(fl, a) + (lp(fl, a) - lp(I_, a))*.7, hf - .05, hf - .015, 'metal_galv_dirty')
            for t in np.arange(2.5, L - 1, 7.5):                                 # scupper with leader box outside
                c = (P[k] + (P[k+1] - P[k])*t/L)
                d = _unit(P[k+1] - P[k])
                s = _unit(O_[k] - I_[k])
                F, _, _ = _face(c + d*.17 - s*(w/2 + .022), -d, up)
                mb.box((0, .02, -.01), (.34, .2, .012), DARK, 0, F)
                _frame_rect(mb, (F @ T(-.04, -.02, 0), .42, .27), .04, 'metal_galv_dirty', .02, back=0)
    return _emit(mb, coll, 'parapet')


# ================================================================ litter
def _in_poly(p, poly):
    x, y = p[:, 0], p[:, 1]
    q = np.asarray(poly, float)
    ins = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(q, np.roll(q, -1, 0)):
        c = (y0 > y) != (y1 > y)
        ins ^= c & (x < (x1 - x0)*(y - y0)/np.where(y1 == y0, 1e-9, y1 - y0) + x0)
    return ins


def _litter():
    """Shared library of small roof litter, [(mesh, weight)]."""
    if 'litter' in _CACHE:
        return _CACHE['litter']
    rr = rng('litter')
    out = []

    def add(name, w, fn):
        mb = MB('lit' + name)
        fn(mb)
        out.append((mb.mesh('KR_lit_' + name), w))

    def gravel(mb, n=26, s=.2):
        for k in range(n):
            p = np.clip(rr.normal(0, s, 2), -1.6*s, 1.6*s)
            q = rr.uniform(.008, .028)
            _blob(mb, (*p, q*.5), (q, q*.8, q*.6), rr.choice(['roof_gravel', 'concrete_dirty']), rr, 5, .2, -q*.5)

    def leaves(mb, n=24, s=.2):
        for k in range(n):
            p, q, a = np.clip(rr.normal(0, s, 2), -1.6*s, 1.6*s), rr.uniform(.03, .065), rr.uniform(0, 360)
            M = T(*p, .012 + rr.uniform(0, .02)) @ R(a) @ R(rr.uniform(-25, 25), 'x') @ R(rr.uniform(-20, 20), 'y')
            V = np.array([(-q, 0, 0), (-.2*q, -.5*q, .15*q), (q, 0, .1*q), (-.1*q, .5*q, .18*q)])
            mb.add(V @ M[:3, :3].T + M[:3, 3], [[0, 1, 2], [0, 2, 3]], 'kit_leaf')

    def bottle(mb):
        _lathe(mb, [(0, -.11), (.033, -.11), (.035, .04), (.013, .09), (.013, .12), (0, .12)], 'glass_window' if rr.random() < .5 else 'metal_green', 10, T(0, 0, .035) @ R(90, 'x'))

    def can(mb):
        _lathe(mb, [(0, -.06), (.03, -.06), (.033, -.05), (.033, .05), (.028, .06), (0, .055)], 'metal_alu', 12, T(0, 0, .033) @ R(90, 'y'))

    def board(mb):
        mb.box((-.55, -.06, .0), (.55, .06, .028), 'kit_board', .003)
        mb.box((-.3, -.1, .028), (.35, .02, .05), 'kit_board', .003, R(27))

    def sheet(mb):
        mb.grid((-.45, -.3, .01), (.9, 0, 0), (0, .6, 0), 8, 6, 'kit_cardboard', lambda u, v: np.stack([0*u, 0*u, .03*np.sin(u*5 + 1)*v + .02*np.sin(v*7)**2], 1))

    def rag(mb):
        f = rr.uniform(0, 6, 6)
        mb.grid((-.3, -.24, 0), (.6, 0, 0), (0, .48, 0), 14, 12, 'kit_tarp_grey', lambda u, v: np.stack(
            [.08*np.sin(v*9 + f[0]), .08*np.sin(u*8 + f[1]), .035 + .03*np.sin(u*13 + f[2])*np.sin(v*11 + f[3]) + .012*np.sin(u*29 + v*17)], 1))

    def paper(mb):
        for k in range(5):
            p = rr.uniform(-.45, .45, 2)
            s = rr.choice([.1, .15, .21])
            a = rr.uniform(0, 360)
            c = rr.uniform(.02, .07)
            mb.grid(_v(*p, .008), _p(a, s), _p(a + 90, s*.7), 4, 3, 'kit_paper', lambda u, v: np.stack([0*u, 0*u, c*(u - .4)**2*2 + .01*np.sin(v*5)], 1))

    def offcut(mb):
        t = np.linspace(0, 11, 34)
        mb.tube(np.stack([(.2 + .006*t)*np.cos(t), (.2 - .004*t)*np.sin(t), .014 + .004*t + .012*np.sin(t*2.7)], 1), .011, 'rubber_black', 5, bend=.01)

    def wire(mb):
        P = np.c_[np.cumsum(rr.normal(.12, .07, 12)) - .7, np.cumsum(rr.normal(0, .1, 12)), np.full(12, .012)]
        mb.tube(P, .008, rr.choice(['rubber_black', 'metal_rust']), 5, bend=.08)

    def brick(mb):
        for k in range(3):
            mb.cbox((*rr.normal(0, .16, 2), .034), (.2, .1, .066), rr.choice(['brick_red', 'brick_tan', 'concrete_dirty']), .006, rr.uniform(0, 180))

    def pipebit(mb):
        mb.cyl((-.5, 0, .03), (.5, .08, .03), .028, 'metal_rust', 10)
        mb.cyl((-.2, .2, .02), (.3, .12, .02), .018, 'metal_galv_dirty', 8)

    def bag(mb):
        _blob(mb, (0, 0, .07), (.27, .2, .11), 'plastic_white', rr, 12, .24, -.07)
        _blob(mb, (.22, .12, .04), (.1, .08, .05), 'plastic_white', rr, 8, .3, -.04)

    def metal(mb):
        mb.box((-.4, -.14, .0), (.4, .14, .012), 'metal_galv_dirty', 0, R(4, 'y') @ T(0, 0, .03))

    def paver(mb):
        mb.cbox((0, 0, .025), (.45, .45, .05), 'concrete_dirty', .008)

    for a in (('gravelA', 9, gravel), ('gravelB', 7, lambda m: gravel(m, 40, .36)), ('leafA', 7, leaves), ('leafB', 6, lambda m: leaves(m, 40, .36)), ('paper', 2.6, paper),
              ('bottle', 1.6, bottle), ('can', 2, can), ('board', 1.6, board), ('sheet', .35, sheet), ('rag', 1.2, rag), ('offcut', .8, offcut), ('wire', 1.6, wire),
              ('brick', 1.2, brick), ('pipebit', 1, pipebit), ('bag', .25, bag), ('metal', .4, metal), ('paver', .7, paver)):
        add(*a)
    _CACHE['litter'] = out
    return out


def _decal_mesh(name):
    if name not in _CACHE:
        mb = MB(name)
        mb.quad((-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0), name, uv='unit')
        _CACHE[name] = mb.mesh('KR_' + name)
    return _CACHE[name]


def debris(coll, poly, z, density=.8, seed=0, puddles=.02, avoid=()):
    """Litter drifts toward the edges of the polygon (wind) and clumps; puddles and dried stains are 6-9 mm decals."""
    rr = rng(f'debris{seed}')
    q = np.asarray(poly, float)
    lo, hi = q.min(0), q.max(0)
    area = abs((q[:, 0]*np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1)*q[:, 1]).sum())/2

    def scatter(n, margin=0.):
        p = np.zeros((0, 2))
        while n > 0 and len(p) < n:
            c = rr.uniform(lo, hi, (max(64, n*3), 2))
            c = c[_in_poly(c, q)]
            for x0, y0, x1, y1 in avoid:
                c = c[~((c[:, 0] > x0 - margin) & (c[:, 0] < x1 + margin) & (c[:, 1] > y0 - margin) & (c[:, 1] < y1 + margin))]
            if len(c) == 0:
                return c
            p = np.vstack([p, c])
        return p[:n]

    def edge_dist(p):
        d = np.full(len(p), 1e9)
        for a, b in zip(q, np.roll(q, -1, 0)):
            t = np.clip(((p - a) @ (b - a))/max((b - a) @ (b - a), 1e-9), 0, 1)
            d = np.minimum(d, np.linalg.norm(p - a - t[:, None]*(b - a), axis=1))
        return d

    lib = _litter()
    n = int(area*density)
    p = scatter(n*3)
    out = []
    if len(p):
        keep = rr.random(len(p)) < .16 + .84*np.exp(-edge_dist(p)/.7)
        idx = np.r_[np.where(keep)[0], np.where(~keep)[0]][:n]
        p = p[idx]
        wt = np.array([w for _, w in lib])
        which = rr.choice(len(lib), len(p), p=wt/wt.sum())
        rad = np.array([max(math.hypot(v.co.x, v.co.y) for v in m.vertices) for m, _ in lib])
        ed = edge_dist(p)                                                        # nothing may hang over the polygon edge
        for _ in range(6):
            bad = rad[which]*.75 > ed
            which[bad] = rr.choice(len(lib), int(bad.sum()), p=wt/wt.sum())
        ok = rad[which]*.5 <= ed
        p, which, ed = p[ok], which[ok], ed[ok]
        M = np.array([T(*c, z) @ R(rr.uniform(0, 360)) @ S(min(rr.uniform(.75, 1.3), e/r_)) for c, e, r_ in zip(p, ed, rad[which])]).reshape(-1, 4, 4)
        _N[0] += 1
        out.append(instances(f'KR_debris_{_N[0]}', [m for m, _ in lib], M, coll, which))
    for k, (nm, dens, a, b) in enumerate((('kit_stain', .07, .5, 2.6), ('kit_puddle', puddles, .7, 2.4))):
        c = scatter(int(round(area*dens)), .1)
        ed = edge_dist(c) if len(c) else []
        for i, (x, y) in enumerate(c):
            s = min(rr.uniform(a, b), 2*ed[i] - .05)                             # stay on the roof
            if s < .3:
                continue
            out.append(place(_decal_mesh(nm), T(x, y, z + .005 + .0011*(i % 7) + .009*k) @ S(s, s*rr.uniform(.55, 1), 1), coll, nm))
    return out
