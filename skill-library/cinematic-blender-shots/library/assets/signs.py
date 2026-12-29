"""SIGNS: two LED billboard towers and the plaza kiosk, plus helpers other sign-bearing modules use.

build()                                   BB1 + BB2 + KIOSK into collection 'signs'
letters(mb, word, m, width, depth, ...)   real extruded channel letters (outlines from textures/signs/letters.json)
panel(mb, lo, hi, mat, ...)               framed sign box with a unit-mapped face toward -Y (or any 4x4)
catwalk(mb, inner, outer, z, ...)         ribbed steel service walk between two poly-lines
storefront(mb, ...)                       glazed shopfront with a lit room behind it
"""
import json
from mathutils.geometry import tessellate_polygon
from assets import kit_roof as K
from lib.core import *

WHT, GRY, DRK, GLV = 'metal_white', 'metal_grey', 'metal_dark', 'metal_galv'
_L = None


# ------------------------------------------------------------------ helpers
def letters(b, word, m, width, depth=.18, height=None, face='letter_white', side='letter_side', standoff=.06):
    """Channel letters. m: 4x4 whose +X runs along the text, +Y up, +Z out of the wall; origin = left baseline corner."""
    global _L
    if _L is None: _L = json.load(open(ROOT + '/textures/signs/letters.json'))
    g = _L[word]; A = np.array([p for q in g for c in q for p in c]); lo, hi = A.min(0), A.max(0); sx = width/(hi[0]-lo[0]); sy = height/(hi[1]-lo[1]) if height else sx
    for q in g:
        cs = [(np.array(c)-lo)*[sx, sy] for c in q]
        if not cs: continue
        P = np.vstack(cs); tri = np.array(tessellate_polygon([[Vector((*p, 0)) for p in c] for c in cs])); t = P[tri]
        w = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]) < 0; tri[w] = tri[w][:, ::-1]; n = len(P); z1 = standoff+depth; r = b.r.random()
        b.add(np.c_[P, np.full(n, z1)] @ m[:3, :3].T + m[:3, 3], tri, face, None, r); k = 0
        big = max(cs, key=lambda c: abs(_area(c)))
        for c in cs:
            c = c if (_area(c) > 0) == (c is big) else c[::-1]; j = np.arange(len(c)); i2 = (j+1) % len(c); e = len(c)
            V = np.vstack([np.c_[c, np.full(e, standoff)], np.c_[c, np.full(e, z1)]]); b.add(V @ m[:3, :3].T + m[:3, 3], np.stack([j, i2, i2+e, j+e], 1), side, None, r)
    return b


def _area(c): return float((c[:, 0]*np.roll(c[:, 1], -1)-np.roll(c[:, 0], -1)*c[:, 1]).sum())


WALL_S = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)      # local x,y,z -> +X, +Z, -Y (a wall facing the camera)
WALL_W = np.array([[0, 0, -1, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)     # text runs toward -Y, faces -X (sunlit street side)
WALL_E = np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)


def panel(b, m, w, h, face, depth=.25, rim=.08, rim_mat=DRK, back=True, uv=((0, 0), (1, 1)), bolts=True):
    """Sign cabinet in wall frame m (origin = lower left corner on the wall, +Z out)."""
    if back: b.box((0, 0, 0), (w, h, depth-.03), rim_mat, 0, m)
    (u0, v0), (u1, v1) = uv; V = np.array([[rim, rim, depth-.025], [w-rim, rim, depth-.025], [w-rim, h-rim, depth-.025], [rim, h-rim, depth-.025]]) @ m[:3, :3].T + m[:3, 3]
    b.add(V, [0, 1, 2, 3], face, np.array([[[u0, v0], [u1, v0], [u1, v1], [u0, v1]]], float))
    for lo, hi in (((0, 0), (w, rim)), ((0, h-rim), (w, h)), ((0, rim), (rim, h-rim)), ((w-rim, rim), (w, h-rim))): b.box((*lo, depth-.05), (*hi, depth+.015), rim_mat, .008, m)
    return b


def polyline(P, n=None):
    P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return (lambda q: np.stack([np.interp(np.asarray(q)*s[-1], s, P[:, k]) for k in range(P.shape[1])], -1)), s[-1]


def bez(a, c, d, n=48): t = np.linspace(0, 1, n+1)[:, None]; return (1-t)**2*np.array(a, float)+2*t*(1-t)*np.array(c, float)+t*t*np.array(d, float)


def offset(P, d):
    """offset an open plan polyline to its right-hand side (outward for a front running -X -> +X seen from the camera)"""
    P = np.asarray(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)+1e-9; return P+d*np.stack([t[:, 1], -t[:, 0]], 1)


def catwalk(b, inner, outer, z, step=.95, rib=.42, rail=0., mat=WHT, rise=0., grate=True, rnd=None):
    """Ribbed walk: two box rails, cross ribs (deep tapered plates), expanded-metal deck; optional hand rail on the outer edge. rise lifts the outer rail."""
    fi, L = polyline(inner); fo, Lo = polyline(outer); n = max(2, int(round(max(L, Lo)/step))); t = np.linspace(0, 1, n+1); I, O = fi(t), fo(t)
    for k in range(n+1):
        p, q = np.r_[I[k], z], np.r_[O[k], z+rise]; d = q-p; L_ = np.linalg.norm(d[:2])
        if L_ < .05: continue
        u = np.r_[d[:2]/L_, 0]; s = np.array([-u[1], u[0], 0])*.028
        V = [p+[0, 0, .07], q+[0, 0, .07], q+[0, 0, -.10], p+[0, 0, -rib]]; V = np.array([v+s for v in V]+[v-s for v in V]); F = [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]
        n0 = np.cross(V[1]-V[0], V[2]-V[0]) @ s; b.add(V, F if n0 > 0 else [f[::-1] for f in F], mat)
        if rail: b.beam(q, q+[0, 0, rail], .045, .045, mat)
    fine = np.linspace(0, 1, max(n, 24)+1); I2, O2 = fi(fine), fo(fine)
    for k in range(len(fine)-1):
        b.beam(np.r_[I2[k], z], np.r_[I2[k+1], z], .10, .14, mat); b.beam(np.r_[O2[k], z+rise], np.r_[O2[k+1], z+rise], .12, .16, mat)
        for h in ((rail, rail*.55) if rail else ()): b.beam(np.r_[O2[k], z+rise+h], np.r_[O2[k+1], z+rise+h], .038, .038, mat)
        if grate:
            for a in (.22, .40, .58, .76):
                p, q = I2[k]*(1-a)+O2[k]*a, I2[k+1]*(1-a)+O2[k+1]*a; b.beam(np.r_[p, z+rise*a+.01], np.r_[q, z+rise*a+.01], .11, .025, GLV)
    return b


def storefront(b, x0, x1, y, z0, z1, depth=3.2, bays=None, seed=0, door=None, m=None, frame_mat=DRK, light='shop_warm', sill=.35):
    """Shopfront in plane y facing -Y, with a furnished lit room behind. m optionally re-orients the whole thing."""
    z0 = max(z0, .17)                                                                # pavement is at z .15
    r = rng(f'sf{seed}{x0}{y}'); W = x1-x0; n = bays or max(1, int(round(W/1.9))); w = W/n; B = lambda lo, hi, mt, bv=0, rnd=None: b.box(lo, hi, mt, bv, m, rnd); q = r.random()
    B((x0, y+.06, z0), (x1, y+.14, z0+sill), frame_mat, .01); B((x0, y+.02, z1-.10), (x1, y+.16, z1), frame_mat, .01); zt = z0+(z1-z0)*.74; B((x0, y+.03, zt-.035), (x1, y+.14, zt+.035), frame_mat, .01)
    for k in range(n+1): B((x0+k*w-.035, y+.01, z0), (x0+k*w+.035, y+.15, z1), frame_mat, .01)
    for k in range(n):
        for lo, hi in ((z0+sill, zt-.03), (zt+.03, z1-.1)):
            V = np.array([[x0+k*w+.03, y+.09, lo], [x0+(k+1)*w-.03, y+.09, lo], [x0+(k+1)*w-.03, y+.09, hi], [x0+k*w+.03, y+.09, hi]]); b.add(V if m is None else V @ m[:3, :3].T + m[:3, 3], [0, 1, 2, 3], 'shop_glass')
        if door is not None and k % n == door % n:
            B((x0+k*w+.2, y+.03, z0), (x0+k*w+.28, y+.12, zt), GLV); B((x0+(k+1)*w-.28, y+.03, z0), (x0+(k+1)*w-.2, y+.12, zt), GLV); B((x0+(k+.5)*w-.02, y-.03, z0+.8), (x0+(k+.5)*w+.02, y+.02, z0+1.6), 'metal_alu')
    y0, y1 = y+.16, y+depth                                                         # room shell (faces inward)
    B((x0, y0, z0+.005), (x1, y1, z0+.02), 'shop_floor', 0, q); B((x0, y1, z0), (x1, y1+.08, z1), 'shop_wall', 0, r.random()); B((x0-.04, y0, z0), (x0, y1, z1), 'shop_wall', 0, q); B((x1, y0, z0), (x1+.04, y1, z1), 'shop_wall', 0, q); B((x0, y0, z1), (x1, y1, z1+.05), 'shop_wall', 0, .95)
    for k in range(max(1, int(W/1.6))): x = x0+(k+.5)*W/max(1, int(W/1.6)); B((x-.5, y+.5, z1-.07), (x+.5, y+.62, z1-.04), light); B((x-.3, y1-.6, z1-.07), (x+.3, y1-.45, z1-.04), light)
    for k in range(int(W/.8)):                                                       # window display (plinths, stacked goods) and shelving
        x = x0+.4+k*.8
        if r.random() < .75:
            h = r.uniform(.12, .4); B((x-.32, y+.3, z0+.02), (x+.30, y+.8, z0+h), ('wood_plank', 'plastic_white', 'metal_grey')[int(r.integers(3))], .01)
            for j in range(int(r.integers(2, 7))): u, v, s = x-.24+r.uniform(0, .44), y+.36+r.uniform(0, .36), r.uniform(.04, .10); B((u-s/2, v-s/2, z0+h), (u+s/2, v+s/2, z0+h+r.uniform(.06, .30)), 'shop_goods', .01)
        for s in range(3):
            B((x-.36, y1-.35, z0+.5+s*.55), (x+.36, y1-.02, z0+.54+s*.55), 'metal_white')
            for j in range(7):
                if r.random() < .8: B((x-.35+j*.10, y1-.30, z0+.54+s*.55), (x-.27+j*.10, y1-.08, z0+.54+s*.55+r.uniform(.10, .40)), 'shop_goods')
        if r.random() < .35: B((x-.35, y+1.4, z0+.02), (x+.4, y+2.0, z0+r.uniform(.7, 1.1)), 'wood_plank', .015)
        if r.random() < .25: u, v = x+r.uniform(-.2, .2), y+1.1; p = np.array([u, v, 0, 1.]) if m is None else m @ [u, v, 0, 1.]; b.cyl((*p[:2], z0+.02), (*p[:2], z0+1.45), .19, 'shop_goods', 8, .13); b.cyl((*p[:2], z0+1.47), (*p[:2], z0+1.72), .10, 'wood_tank', 8, .09)      # a customer, seen only as a shape
    return b


def screen(b, P, z0, z1, mat, nx, ny, sub=6, jit=.006, seed=0, gap=.006):
    """Curved LED wall from plan polyline P: one slightly mis-seated cabinet per module, unit UVs across the whole wall."""
    f, L = polyline(P); r = rng(f'scr{seed}')
    for i in range(nx):
        for j in range(ny):
            t = (i+np.linspace(0, 1, sub+1))/nx; t[0] += gap/L; t[-1] -= gap/L; v0, v1 = (j/ny)+gap/(z1-z0), ((j+1)/ny)-gap/(z1-z0); p = f(t); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nrm = np.stack([d[:, 1], -d[:, 0]], 1)
            o = r.normal(0, jit); a = r.normal(0, jit*.5); lo, hi = p+nrm*(o+a), p+nrm*(o-a); zz = [z0+v*(z1-z0) for v in (v0, v1)]; n = sub+1
            V = np.vstack([np.c_[lo, np.full(n, zz[0])], np.c_[hi, np.full(n, zz[1])]]); k = np.arange(sub); F = np.stack([k, k+1, k+1+n, k+n], 1); U = np.vstack([np.c_[t, np.full(n, v0)], np.c_[t, np.full(n, v1)]]); b.add(V, F, mat, U[F], None, True)
    return b


def wall(b, P, z0, z1, mat, seam=0., seam_mat=None, smooth=False):
    """vertical skin along an open plan polyline (outward = right-hand side), with standing seams"""
    P = np.asarray(P, float); n = len(P); V = np.vstack([np.c_[P, np.full(n, z0)], np.c_[P, np.full(n, z1)]]); k = np.arange(n-1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    F = np.stack([k, k+1, k+1+n, k+n], 1); U = np.vstack([np.c_[s, np.full(n, z0)], np.c_[s, np.full(n, z1)]]); b.add(V, F, mat, U[F], None, smooth)
    if seam:
        f, L = polyline(P); m = max(1, int(L/seam))
        for t in np.linspace(0, 1, m+1): p = f([t])[0]; b.cbox((*p, (z0+z1)/2), (.05, .05, z1-z0), seam_mat or mat)
    return b


# ------------------------------------------------------------------ BB1
FL, FM, FR = (-31.0, 16.9), (-24.8, 16.3), (-18.2, 22.6)
BLp, BRp = (-34.1, 28.2), (-17.9, 29.0)


def bb1(c):
    b = MB('bb1'); z0, z1, zb, zt = 11.0, 35.6, 10.3, 36.1; front = bez(FL, FM, FR); r = rng('bb1')
    left = np.array([BLp, FL], float); right = np.array([FR, BRp], float); back = np.array([BRp, BLp], float)
    # core walls, screen plenum
    wall(b, offset(front, -.22), zb, zt, DRK); wall(b, left, zb, zt, GRY, 1.35, GLV); wall(b, right, zb, zt, GRY, 1.1, GLV); wall(b, back, zb, zt, GRY, 1.6, GLV)
    screen(b, front, z0, z1, 'led_bb1', 9, 16, seed=1)
    # bezel: rolled channels above and below, side posts
    for z, h in ((zb, z0-zb-.02), (z1+.02, zt-z1-.02)): wall(b, offset(front, .05), z, z+h, GRY, 1.43, GLV, True); P = offset(front, .05); Q = offset(front, -.22); _cap(b, Q, P, z+h, GRY); _cap(b, Q, P, z, GRY, down=True)
    for p in (FL, FR): b.cyl((*p, zb), (*p, zt), .14, GRY, 14)
    # grey corner casing then the blue strip on the splayed left flank
    u = np.array(FL)-np.array(BLp); u /= np.linalg.norm(u); n = np.array([u[1], -u[0]]); Lf = np.linalg.norm(np.array(FL)-BLp)
    if n @ np.array([-1, -1]) < 0: n = -n
    s0, s1 = .45, Lf-3.3; A, B_ = np.array(BLp)+u*s0+n*.12, np.array(BLp)+u*s1+n*.12; screen(b, np.array([A, B_]), 11.3, 35.2, 'led_side', 3, 24, 1, .004, 5)
    for q in (s0-.06, s1+.06): p = np.array(BLp)+u*q+n*.08; b.cbox((*p, 23.2), (.12, .12, 24.4), GLV)
    for z in np.arange(12, 35, 2.4): p = np.array(BLp)+u*(s1+.9)+n*.05; q = np.array(BLp)+u*(Lf-.5)+n*.05; b.beam((*p, z), (*q, z), .04, .07, GLV)          # casing battens
    b.tube([(*(np.array(BLp)+u*(Lf-1.6)+n*.10), z) for z in (10.2, 22, 36.0)], .06, GLV, 8)
    # ladder + conduits on the avenue side
    d = np.array(BRp)-FR; d /= np.linalg.norm(d); nn = np.array([1., 0]); p0 = np.array(FR)+d*2.2+nn*.25; p1 = p0+d*.5
    for p in (p0, p1): b.beam((*p, 10.4), (*p, 37.1), .05, .03, GLV)
    for z in np.arange(10.6, 37, .3): b.cyl((*p0, z), (*p1, z), .014, GLV, 6, caps=False)
    for k in range(4): p = np.array(FR)+d*(3.6+.16*k)+nn*.1; b.cyl((*p, 10), (*p, 36), .035+.01*(k % 2), GLV, 7, caps=False)
    # roof deck: recessed tray, curved inner up-stand, crown catwalks
    inner = offset(front, -3.4); roof = np.vstack([offset(front, -.2), [BRp], [BLp]]); b.prism(roof, zt-.6, zt-.45, DRK, top_mat='roof_membrane_grey')
    ip = [(*p, zt-.1) for p in inner[4:-3]]; b.tube(ip, .07, WHT, 8)
    for k in range(4, len(inner)-3, 6): b.beam((*inner[k], zt-.45), (*inner[k], zt-.1), .05, .05, WHT)
    mid_ = offset(front, -1.9); wall(b, mid_[2:-2][::-1], zt-.45, zt-.12, GRY, 1.2, GLV, True); _cap(b, offset(front, -.22), mid_, zt-.12, GRY)
    for k in range(0, len(front)-1, 3): b.beam((*offset(front, -.25)[k], zt-.08), (*mid_[k], zt-.08), .05, .07, GLV)          # radial roof ribs
    catwalk(b, offset(front, .10), offset(front, 1.35), zt-.02, .92, .55, 0, WHT, .10); catwalk(b, offset(front, .08), offset(front, 1.15), zb+.1, .92, .65, .55, GRY, 0)
    ln = np.array([-u[1]*0, 0]); Lp = lambda o: np.array([np.array(BLp)-u*.4+n*o, np.array(FL)+u*.9+n*o]); catwalk(b, Lp(-1.15), Lp(.35), zt+.25, .62, .4, 0, WHT, .35)                 # left flank: broad white ladder frame
    Rp = lambda o: np.array([np.array(FR)-d*1.0+nn*o, np.array(BRp)+d*.3+nn*o]); catwalk(b, Rp(-.9), Rp(.5), zt+.2, .72, .4, 0, WHT, .3)
    Bp = lambda o: np.array([[BLp[0]-.2, BLp[1]+o], [BRp[0]+.2, BRp[1]+o]]); catwalk(b, Bp(-.9), Bp(.35), zt+.35, .85, .4, .9, WHT, .2)
    # equipment: two rows of black louvred power supplies, dishes, cabinets
    for row, (yy, zz) in enumerate(((26.9, .9), (25.6, .35))):
        x0, w = -31.6, .62; b.box((x0-.1, yy-.1, zt-.45), (x0+9*w+.1, yy+.75, zt+zz-.35), WHT, .02)
        for k in range(9):
            b.box((x0+k*w+.04, yy-.05, zt+zz-.33), (x0+(k+1)*w-.04, yy+.70, zt+zz+.28), 'metal_black', .015)
            for q in range(5): b.box((x0+k*w+.07, yy-.075, zt+zz-.26+q*.10), (x0+(k+1)*w-.07, yy-.05, zt+zz-.21+q*.10), DRK)
    for k, (x, y) in enumerate(((-23.6, 26.6), (-22.2, 26.9), (-20.8, 27.2))): b.box((x, y, zt-.45), (x+1.0, y+.8, zt+.35+.2*(k % 2)), GRY, .03); b.box((x+.1, y-.02, zt-.2), (x+.9, y, zt+.2), DRK)
    b.tube([(-25.9, 26, zt-.36), (-25, 24.5, zt-.36), (-21, 25.5, zt-.36), (-19, 27.5, zt-.36)], .05, GLV, 8)
    # support: raking columns, ring beam, bracing down to the podium roof
    legs = [(-30.2, 18.6), (-25.0, 19.4), (-19.4, 23.6), (-19.2, 28.0), (-26.0, 27.5), (-32.8, 27.2)]
    for k, p in enumerate(legs): b.ibeam((*p, 8.2), (*p, zb), .42, .42, 'metal_grey', .05); b.cbox((*p, 8.36), (.8, .8, .08), GRY, .01); q = legs[(k+1) % len(legs)]; b.ibeam((*p, zb-.25), (*q, zb-.25), .25, .4, GRY, .03); b.angle((*p, 8.5), (*q, zb-.4), .10, GLV)
    b.prism(np.vstack([offset(front, -.2), [BRp], [BLp]]), zb-.02, zb, GRY, top=False, bottom=True, sides=False)
    for x in (-29.5, -27, -24.5, -22, -20): t = (x+31)/12.8; p = np.array([np.interp(x, front[:, 0], offset(front, 1.1)[:, 1])]); b.beam((x, p[0], zb+.15), (x, p[0]-.9, zb+.25), .05, .05, GRY); b.cbox((x, p[0]-1.0, zb+.28), (.42, .3, .16), 'metal_black', .02)      # flood lights
    b.obj('bb1', c); K.put('sat_dish', c, T(-33.2, 27.2, zt+.4) @ R(150), 1, r=.55); K.put('whips', c, T(-18.6, 28.4, zt+.3), 2, n=3, h=2.6, spread=.8); K.put('condenser', c, T(-28.0, 23.8, zt-.45), 1); K.put('condenser', c, T(-26.7, 23.9, zt-.45), 2)
    K.put('tv_aerial', c, T(-34.3, 28.3, zt+.4), 1, h=2.2)


def _cap(b, A, B, z, mat, down=False):
    """horizontal strip between two equal-length plan polylines"""
    n = len(A); V = np.vstack([np.c_[A, np.full(n, z)], np.c_[B, np.full(n, z)]]); k = np.arange(n-1); F = np.stack([k, k+1, k+1+n, k+n], 1); P = V[F[0]]
    if (np.cross(P[1]-P[0], P[2]-P[0])[2] > 0) == down: F = F[:, ::-1]
    b.add(V, F, mat)


# ------------------------------------------------------------------ BB2
def bb2(c):
    b = MB('bb2'); y = 57.2; X0, X1 = -34.2, -20.2; z0, z1, zb, zt = 10.4, 34.0, 9.6, 38.3
    front = np.stack([np.linspace(X0, X1, 33), y-.45*np.sin(np.linspace(0, np.pi, 33))], 1); rb = bez((-18.3, 57.9), (-20.2, 65.2), (-31.8, 66.4), 30); left = np.array([(-36.9, 66.2), (X0, y)], float)
    plan = np.vstack([front[1:-1]+[0, .25], [(-18.6, y+.1)], rb, [(-36.9, 66.2)], [(X0, y+.2)]])
    wall(b, offset(front, -.25), zb, zt, DRK); wall(b, left, zb, zt, GRY, 1.35, GLV); wall(b, rb, zb, zt, GRY, 1.3, GLV, True); wall(b, np.array([(-31.8, 66.4), (-36.9, 66.2)]), zb, zt, GRY, 1.3, GLV)
    screen(b, front, z0, z1, 'led_bb2', 8, 14, seed=2)
    # ticker rows, shadow gaps, header cabinet
    for k, (a, h, mt) in enumerate(((34.12, .86, 'led_ticker'), (35.14, .70, 'led_ticker2'))):
        P = offset(front, .22+.12*k); b.add(*_strip(P, a, a+h), mt, _stripuv(P)); wall(b, P[::-1], a-.06, a+h+.06, DRK); _cap(b, offset(front, -.2), P, a+h+.06, DRK); _cap(b, offset(front, -.2), P, a-.06, DRK, True)
    H = (36.0, 39.7); b.box((-34.75, y-1.15, H[0]), (-20.15, y-.6, H[1]), 'metal_grey', .04); V = [(-34.62, y-1.165, H[0]+.12), (-20.28, y-1.165, H[0]+.12), (-20.28, y-1.165, H[1]-.12), (-34.62, y-1.165, H[1]-.12)]; b.quad(*V, 'led_header', 'unit')
    for x in np.arange(-34.2, -20, 1.75):                                          # back stays of the header
        b.beam((x, y-.6, H[1]-.3), (x, y+1.6, zt), .08, .08, GLV); b.beam((x, y-.6, H[0]+.3), (x, y+.2, H[0]+.3), .08, .08, GLV); b.beam((x, y-.6, H[0]), (x, y-.6, H[1]), .09, .12, GLV)
    catwalk(b, [(-34.7, y-.5), (-20.2, y-.5)], [(-34.7, y+.5), (-20.2, y+.5)], H[1]-.55, 1.2, .2, 0, GLV)
    # right column and its running dashes, left flank strip
    b.box((-20.12, y-.35, zb), (-18.95, y+1.0, zt), GRY, .04)
    for z in np.arange(11, 38, 1.5): b.box((-20.10, y-.365, z), (-18.97, y-.345, z+.03), DRK)
    b.box((-18.94, y-.42, zb+.4), (-18.50, y+.5, 35.2), DRK, .02); b.quad((-18.90, y-.43, zb+.5), (-18.54, y-.43, zb+.5), (-18.54, y-.43, 35.1), (-18.90, y-.43, 35.1), 'led_dash', 'unit')
    u = np.array([X0, y])-np.array([-36.9, 66.2]); Lf = np.linalg.norm(u); u /= Lf; n = np.array([u[1], -u[0]]); A = np.array([-36.9, 66.2])
    screen(b, np.array([A+u*.4+n*.12, A+u*(Lf-.5)+n*.12]), 10.6, 29.6, 'led_side', 3, 18, 1, .004, 7)
    # roof: tray, plant, curved crown of ribs
    b.prism(plan, zt-.75, zt-.6, GRY, top_mat='roof_silver'); rim = offset(rb, 0)
    catwalk(b, offset(rb, -1.0), offset(rb, .55), zt+.15, .80, .5, 0, WHT, .55); catwalk(b, offset(left, -.8), offset(left, .55), zt+.1, .80, .45, 0, WHT, .4)
    catwalk(b, [(-20.3, y-.6), (-18.0, y+.9)], [(-19.0, y-1.5), (-16.9, y+.2)], zt-.2, .6, .5, 0, WHT, .5); catwalk(b, offset(front, .1), offset(front, 1.0), zb+.1, 1.0, .5, .9, GRY, 0)
    r = rng('bb2'); b.tube([(-33.6, 60, zt-.5), (-29, 61.5, zt-.5), (-24, 61, zt-.5), (-20.5, 59.5, zt-.5)], .06, GLV, 8)
    for k in range(9): x = -33+k*1.35; yy = np.interp(x, [-34, -20], [63.8, 59.8])-r.uniform(.4, 1.6); b.box((x, yy, zt-.6), (x+r.uniform(.5, 1.05), yy+r.uniform(.5, .9), zt-.6+r.uniform(.35, 1.1)), r.choice([GRY, WHT, 'metal_black', 'metal_galv_dirty']), .03)
    legs = [(-33, 58.2), (-26.8, 58), (-20, 58.6), (-22.5, 62.5), (-30, 65), (-35.6, 65)]
    for k, p in enumerate(legs): b.ibeam((*p, 8.2), (*p, zb), .42, .42, GRY, .05); q = legs[(k+1) % 6]; b.ibeam((*p, zb-.22), (*q, zb-.22), .25, .4, GRY, .03)
    b.prism(plan, zb-.02, zb, GRY, top=False, bottom=True, sides=False); b.obj('bb2', c); K.put('chiller_bank', c, T(-29.5, 62.2, zt-.6), 3, w=2.6, d=1.8, h=.9, n=(2, 1)); K.put('whips', c, T(-32.4, 65.2, zt-.5), 1, n=4, h=3.0, spread=1.0); K.put('sat_dish', c, T(-22.8, 60.4, zt-.6) @ R(200), 2, r=.6)


def _strip(P, a, z): n = len(P); k = np.arange(n-1); return np.vstack([np.c_[P, np.full(n, a)], np.c_[P, np.full(n, z)]]), np.stack([k, k+1, k+1+n, k+n], 1)
def _stripuv(P):
    n = len(P); t = np.linspace(0, 1, n); U = np.vstack([np.c_[t, np.zeros(n)], np.c_[t, np.ones(n)]]); k = np.arange(n-1); return U[np.stack([k, k+1, k+1+n, k+n], 1)]


# ------------------------------------------------------------------ KIOSK
def kiosk(c):
    b = MB('kiosk'); r = rng('kiosk'); y1, y0 = -74.6, -90.0
    for x0, x1 in ((-42.3, -37.0), (-20.9, -18.0)):                                    # two concrete wings with raised rims
        b.box((x0+.3, y0+.3, 0), (x1-.0, y1-.3, 7.55), 'concrete_clean', .03, skip='Z')
        n = int((y1-y0)/3.85)
        for k in range(n): a = y0+.35+k*(y1-y0-.7)/n; b.box((x0+.35, a+.012, 7.5), (x1-.02, a+(y1-y0-.7)/n-.012, 7.62), 'concrete_dirty', .008)
        for lo, hi in (((x0, y0), (x0+.36, y1)), ((x0, y1-.36), (x1, y1)), ((x0, y0), (x1, y0+.36))): b.box((*lo, 7.2), (*hi, 8.0), 'concrete_clean', .03); b.box((lo[0]-.03, lo[1]-.03, 8.0), (hi[0]+.03, hi[1]+.03, 8.05), 'metal_alu', .01)
        s = x0 if x0 < -30 else x1
        if s == x1: b.box((x1-.36, y0, 7.2), (x1, y1, 8.0), 'concrete_clean', .03); b.box((x1-.39, y0, 8.0), (x1+.03, y1, 8.05), 'metal_alu', .01)
        for k in range(4): a = y0+1+k*(y1-y0-2)/3; b.box((s-.03, a-.02, 0), (s+.03, a+.02, 7.2), 'rubber_black')
        for q in range(3): b.cyl((r.uniform(x0+.9, x1-.8), r.uniform(y0+2, y1-1.5), 7.6), (0, 0, 0), .0001, 'rubber_black', 3) if False else None
        for q in range(2): X, Y = (x0+x1)/2+r.uniform(-.5, .5), y0+3+q*6; b.ring((X, Y, 7.62), .16, .10, .03, GLV, 16); b.cyl((X, Y, 7.60), (X, Y, 7.63), .10, 'interior_dark', 16)
    # central lantern: deep dark steel frame, glazed roof, strut with projector box, inner glass walls
    X0, X1, Yf, Yb = -36.9, -21.0, -82.4, y1; zt = 8.5
    for lo, hi in (((X0, Yb-.7), (X1, Yb)), ((X0, Yf), (X1, Yf+.55)), ((X0, Yf+.55), (X0+.8, Yb-.7)), ((X1-.8, Yf+.55), (X1, Yb-.7))): b.box((*lo, 7.2), (*hi, zt), DRK, .03); b.box((lo[0]+.06, lo[1]+.06, zt), (hi[0]-.06, hi[1]-.06, zt+.02), GRY, .008)
    for lo, hi, sk in (((X0+.8, Yf+.5, 0), (X0+.78, Yb-.7, 7.3), ''), ((X1-.8, Yf+.5, 0), (X1-.78, Yb-.7, 7.3), '')): b.box(lo, hi, 'glass_curtain')
    b.box((X0+.8, Yb-.72, 0), (X1-.8, Yb-.70, 7.3), 'glass_curtain'); b.box((X0, Yf, .0), (X1, Yf+.06, 7.3), 'interior_dark'); b.box((X0+.8, Yf+.1, .0), (X1-.8, Yb-.7, .06), 'interior_dark')
    ys = -79.6; b.beam((X0+.8, ys, 7.75), (X1-.8, ys, 7.75), .22, .26, GLV); b.box((-30.3, ys-.85, 7.3), (-27.6, ys+.75, 8.15), 'metal_galv_dirty', .05); [b.box((-30.1+k*.42, ys-.65, 8.15), (-29.9+k*.42, ys+.55, 8.19), GRY) for k in range(6)]
    b.beam((-29, Yb-.7, 7.9), (-29, ys+.8, 7.9), .10, .14, GLV); b.beam((-29, Yf+.5, 7.9), (-29, ys-.8, 7.9), .10, .14, GLV)
    for k in range(1, 8): x = X0+.8+k*(X1-X0-1.6)/8; b.box((x-.03, Yb-.76, .0), (x+.03, Yb-.72, 7.2), DRK)
    for k in range(0): x = X0+2.5+k*2.7; b.box((x, Yb-2.2, 2.9), (x+1.2, Yb-2.12, 2.95), 'shop_warm')                                                  # deep lit stair hall below
    for k in range(12): b.box((X0+3.5, Yf+1.2+k*.32, .06), (X1-3.5, Yf+1.2+(k+1)*.32, .10+k*.17), 'concrete_dirty', .01)
    # fascia with channel letters, then glazed entrance
    b.box((X0-.02, Yf-.55, 3.6), (X1+.02, Yf, zt-.3), 'metal_black', .03)
    for k in range(1, 6): x = X0+k*(X1-X0)/6; b.box((x-.008, Yf-.562, 3.6), (x+.008, Yf-.545, zt-.32), DRK)
    letters(b, 'kiosk', T(-35.0, Yf-.55, 5.55) @ WALL_S, 12.2, .12, .95)
    b.box((X0-.05, Yf-1.9, 3.35), (X1+.05, Yf+.1, 3.6), DRK, .03); n = 10
    for k in range(n): x = X0+k*(X1-X0)/n; b.box((x+.04, Yf-.1, .1), (x+(X1-X0)/n-.04, Yf-.08, 3.35), 'shop_glass'); b.box((x-.03, Yf-.16, 0), (x+.03, Yf-.02, 3.35), 'metal_alu', .006)
    b.quad((X0+4, Yf+.3, .9), (X1-4, Yf+.3, .9), (X1-4, Yf+.3, 3.1), (X0+4, Yf+.3, 3.1), 'led_kiosk', 'unit')
    # cyan light blade standing proud of the lower right wing
    b.add([(X1+.08, y0+.5, 7.66), (X1+1.1, y0+.5, 7.66), (X1+.32, y0+.5, 8.9), (X1+.08, Yb-1.6, 7.66), (X1+.14, Yb-1.6, 7.66), (X1+.11, Yb-1.6, 7.75)], [[1, 4, 5, 2]], 'led_cyan', np.array([[[0, 0], [0, 1], [1, 1], [1, 0]]], float)); b.add([(X1+.08, y0+.5, 7.66), (X1+.32, y0+.5, 9.0), (X1+.11, Yb-1.6, 7.75), (X1+.08, Yb-1.6, 7.66)], [0, 1, 2, 3], DRK)
    b.box((X0, y0, 0), (X1, Yf-2.2, .18), 'concrete_sidewalk'); b.obj('kiosk', c); K.put('vent_mushroom', c, T(-40.6, -79.5, 7.6), 1); K.put('vent_goose', c, T(-39.2, -86.5, 7.6) @ R(40), 2); K.put('hatch', c, T(-38.6, -76.6, 7.6), 1)
    K.cable_run(c, [(-41.6, -88, 7.66), (-41.5, -82, 7.66), (-40.2, -80.2, 7.66), (-37.3, -79.8, 7.66)], n=2)


def build():
    c = collection('signs'); bb1(c); bb2(c); kiosk(c)
