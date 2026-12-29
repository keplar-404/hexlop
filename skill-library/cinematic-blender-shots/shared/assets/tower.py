"""TOWER - the left modernist slab: precast concrete fins, dark glazing, louvred plant band, open roof well.

Public:  build()
         ROOF_Z      top of the roof floor slab (z)
         ROOF_RECT   (x0, y0, x1, y1) clear roof floor inside the inner wall
         ROOF_CLEAR  same, inside the perimeter walkway (put plant here)
         RAIL_Z, FIN_Y (fin centres on the +X face), FIN_X (fin centres on the -Y face)

Every facade piece is modelled once in a LOCAL frame and instanced:
    x = along the face, left to right seen from outside;  y = into the building, y=0 is the glass line;  z = up.
Dimensions were measured on the reference through the solved camera (storey 5.93 m, window 3.57 m, bays 6.15 / 6.85 m).
"""
from lib.core import *

# ---------------------------------------------------------------- dimensions
X0, X1, Y0, Y1 = -100.0, -49.5, -132.0, -19.9      # outer faces of the fins / corner piers
PROUD = .90                                        # fin front to glass line
PIER = 1.23                                        # corner pier width
SH = .49                                           # half width of a fin at its shoulder
BX, BY = 6.15, 6.85                                # bay module on the +X face / on the -Y face
NX, NY = 18, 7                                     # number of bays
CX = [-128.225 + BX * k for k in range(NX)]        # bay centres (y) on +X face
CY = [-53.625 - BY * k for k in range(NY)]         # bay centres (x) on -Y face
FIN_Y = [c + BX / 2 for c in CX[:-1]]
FIN_X = [c - BY / 2 for c in CY[:-1]]
H, NF, Z_LOBBY = 5.93, 18, 9.20                    # storey height, office storeys, underside of the first storey
Z_LEDGE = Z_LOBBY + NF * H                         # 115.94
Z_LOUV0, Z_LOUV1, Z_TOP = 116.66, 124.75, 126.30
SILL, HEAD = .93, 4.50                             # window opening inside a storey module
ROOF_Z = 120.5
RAIL_Z = 126.62
WALL_IN = 1.05                                     # inner wall panel face, local y
WALK = 1.15                                        # walkway width
GX, GY = X1 - PROUD, Y0 + PROUD                    # nominal glass planes (louvres, ledge and roof are set out from these)
OUT = {'x': .50, 'y': .15}                         # how far the office glazing stands forward of them: shallow ribs on +X, deeper reveals on -Y, as in the plate
ROOF_RECT = (X0 + PROUD + WALL_IN, GY + WALL_IN, GX - WALL_IN, Y1 - PROUD - WALL_IN)
ROOF_CLEAR = (ROOF_RECT[0] + WALK, ROOF_RECT[1] + WALK, ROOF_RECT[2] - WALK, ROOF_RECT[3] - WALK)

CON, PALE, FLANK = 'tower_concrete', 'tower_concrete_pale', 'tower_concrete_flank'
_HALF = [(SH, .25), (SH, -.60), (.375, -.66), (.375, -.855), (.330, -.90), (.215, -.90), (.200, -.872), (.168, -.872), (.153, -.90)]
FIN_PROFILE = [(-x, y) for x, y in _HALF] + _HALF[::-1]
FIN_FLANK = (0, 1, 2, 14, 15, 16)                  # profile edges that face the neighbouring fin: sheltered, sootier
FIN_CHIP = (3, 4, 13, 14)                          # profile corners that spall: front arrises only, the shoulders carry the window frames
PIER_PROFILE = [(-PIER, 1.15), (-PIER, .30), (-1.13, .24), (-1.13, .05), (-1.08, 0), (-.79, 0), (-.775, .028), (-.74, .028), (-.725, 0),
                (-.07, 0), (0, .07), (0, .725), (-.028, .74), (-.028, .775), (0, .79), (0, 1.08), (-.05, 1.13), (-.24, 1.13), (-.30, PIER), (-1.15, PIER)]
PIER_FLANK = (0, 1, 2, 16, 17, 18)
PIER_CHIP = (3, 4, 9, 10, 15, 16)


# ---------------------------------------------------------------- face placement
def east(y: float, z: float = 0, out: float = 0) -> np.ndarray:
    """Local frame -> +X face. out: shift of the glass line outward."""
    return T(GX + out, y, z) @ R(90)


def south(x: float, z: float = 0, out: float = 0) -> np.ndarray:
    return T(x, GY - out, z)


def west(y: float, z: float = 0) -> np.ndarray:
    return T(X0 + PROUD, y, z) @ R(-90)


def north(x: float, z: float = 0) -> np.ndarray:
    return T(x, Y1 - PROUD, z) @ R(180)


# ---------------------------------------------------------------- sculpted concrete
def skin(b: MB, V: np.ndarray, mat_: str, flank: tuple) -> None:
    """Wall faces between stacked rings V[row, point, 3]; ring edges listed in `flank` get the sootier concrete."""
    nz, n = V.shape[:2]
    rn = b.r.random()
    edges = np.arange(n)
    for pick, m in ((~np.isin(edges, flank), mat_), (np.isin(edges, flank), FLANK)):
        i = edges[pick]
        j = (i + 1) % n
        b.add(V.reshape(-1, 3), np.vstack([np.stack([i + k * n, j + k * n, j + (k + 1) * n, i + (k + 1) * n], 1) for k in range(nz - 1)]) if len(i) else [], m, None, rn)


def extrude(b: MB, prof: list, rows: np.ndarray, mat_: str, r: np.random.Generator, chips: tuple = (), rate: float = .05, flank: tuple = ()) -> None:
    """Extrude a CCW plan polygon through z rows with 2 mm cast wobble, spalled arrises and a recessed joint at each end."""
    P = np.asarray(prof, float)
    c = P.mean(0)
    nz, n = len(rows), len(P)
    V = np.zeros((nz, n, 3))
    V[..., :2] = P[None] + r.normal(0, .0022, (nz, n, 2))
    V[..., 2] = rows[:, None]
    for i in chips:
        hit = (r.random(nz) < rate) * r.random(nz) ** 2 * .060
        hit[1:] = np.maximum(hit[1:], hit[:-1] * .25)
        d = c - P[i]
        V[:, i, :2] += hit[:, None] * d / np.linalg.norm(d)
    span = P.max(0) - P.min(0)
    for k in (0, -1):
        V[k, :, :2] = c + (P - c) * (1 - .05 / span)
    skin(b, V, mat_, flank)


def lift_rows(h: float, n: int, r: np.random.Generator) -> np.ndarray:
    z = np.linspace(.03, h - .03, n) + np.r_[0, r.normal(0, h / n * .22, n - 2), 0]
    return np.r_[0, .012, np.sort(z), h - .012, h]


def fin_mesh(i: int):
    r = rng(f'tower fin {i}')
    b = MB(f'tower fin {i}')
    extrude(b, FIN_PROFILE, lift_rows(H, 56, r), CON, r, FIN_CHIP, .06, FIN_FLANK)
    for z in (.75, 2.95, 5.15):                                     # form-tie cones, plugged with darker grout
        for s in (-1, 1):
            b.cyl((s * .378, -.76, z), (s * .3705, -.76, z), .030, 'tower_metal_dark', 8)
    if i % 3 == 0:                                                  # repair patch, slightly proud
        z = r.uniform(1, 4.5)
        b.box((-.32, -.906, z), (r.uniform(-.1, .2), -.87, z + r.uniform(.25, .7)), PALE, .004)
    return b.mesh(f'tw_fin_{i}')


def pier_mesh(i: int, sx: int, sy: int):
    """Corner pier lift; local origin = outer corner, building lies toward -x,+y (mirrored by sx, sy)."""
    r = rng(f'tower pier {i}')
    b = MB(f'tower pier {i}')
    prof = [(x * sx, y * sy) for x, y in PIER_PROFILE]
    chips, flank = PIER_CHIP, PIER_FLANK
    if sx * sy < 0:
        prof = prof[::-1]
        chips = tuple(len(prof) - 1 - k for k in chips)
        flank = tuple((len(prof) - 2 - k) % len(prof) for k in flank)
    extrude(b, prof, lift_rows(H, 64, r), CON, r, chips, .05, flank)
    return b.mesh(f'tw_pier_{i}_{sx}_{sy}')


def column_mesh(i: int):
    """The fin below the first floor: frees itself from the facade and sweeps out to a broad blade on the plaza."""
    r = rng(f'tower column {i}')
    b = MB(f'tower column {i}')
    P = np.asarray(FIN_PROFILE, float)
    rows = np.r_[0.0, .05, np.linspace(.15, Z_LOBBY - .05, 40), Z_LOBBY]
    n = len(P)
    V = np.zeros((len(rows), n, 3))
    for k, z in enumerate(rows):
        u = 1 - z / Z_LOBBY                                         # 0 at the soffit, 1 at the plaza
        front = -.90 - .22 * u ** 2.6
        back = .25 + .22 * np.sin(np.pi * min(u * 1.15, 1) * .5) ** 1.5
        width = 1 - .20 * np.sin(np.pi * u) + .16 * u ** 3
        t = (P[:, 1] + .90) / 1.15                                  # 0 front .. 1 back
        V[k, :, 0] = P[:, 0] * width * (1 - .22 * t * u)
        V[k, :, 1] = front + t * (back - front)
        V[k, :, 2] = z
    V[1:-1, :, :2] += r.normal(0, .002, V[1:-1, :, :2].shape)
    skin(b, V, CON, FIN_FLANK)
    b.box((-.62, -1.20, 0), (.62, .62, .035), 'tower_granite', .008)   # shadow-gap base plate
    return b.mesh(f'tw_column_{i}')


# ---------------------------------------------------------------- office bay
def pane(b: MB, x0: float, x1: float, z0: float, z1: float, y: float = .01, m=None) -> None:
    V = np.array([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])
    b.add(V if m is None else V @ m[:3, :3].T + m[:3, 3], [0, 1, 2, 3], 'tower_glass')


def sash(b: MB, x0: float, x1: float, z0: float, z1: float, kind: str, ang: float) -> None:
    """Opened light: frame + glass swung about its top ('top'), or its left / right stile ('l', 'r')."""
    w, h, f = x1 - x0, z1 - z0, .045
    M = {'top': T(x0, -.02, z1) @ R(-ang, 'x') @ T(0, 0, -h), 'l': T(x0, -.02, z0) @ R(-ang), 'r': T(x1, -.02, z0) @ R(ang) @ T(-w, 0, 0)}[kind]
    k = b.r.random()
    for lo, hi in (((0, -.02, 0), (w, .025, f)), ((0, -.02, h - f), (w, .025, h)), ((0, -.02, f), (f, .025, h - f)), ((w - f, -.02, f), (w, .025, h - f))):
        b.box(lo, hi, 'tower_metal', 0, M, k)
    pane(b, f, w - f, f, h - f, 0, M)
    if kind == 'top':                                               # stay arms
        for x in (x0 + .03, x1 - .03):
            p = M @ np.array([x - x0, 0, .25 * h, 1])
            b.beam((x, .02, z0 + .55 * h), p[:3], .014, .014, 'tower_metal_light')


def blind(b: MB, x0: float, x1: float, r: np.random.Generator, kind: int, drop: float, rnd: float) -> None:
    """Roller (0), venetian (1) or vertical (2) blind hanging from the window head."""
    y, zt = .17, HEAD - .04
    zb = zt - drop * (HEAD - SILL - .10)
    w = x1 - x0
    b.box((x0, y - .03, zt - .07), (x1, y + .05, zt), 'tower_metal_light')
    if kind == 0:
        sag = r.uniform(-.012, .012)
        b.grid((x0 + .02, y, zb), (w - .04, 0, sag), (0, 0, zt - zb), 6, 4, 'tower_blind',
               lambda u, v: np.c_[0 * u, .012 * np.sin(u * 9 + r.random() * 6) * (1 - v), 0 * u], rnd=rnd)
        b.box((x0 + .02, y - .012, zb - .03), (x1 - .02, y + .012, zb), 'tower_metal_light')
    elif kind == 1:
        n = max(2, int((zt - zb) / .062))
        a = math.radians(r.uniform(22, 58))
        dy, dz = .032 * math.cos(a), .032 * math.sin(a)
        z = np.linspace(zb, zt - .07, n)
        tilt = r.uniform(-.02, .02) if drop < .95 else 0.0
        V = np.stack([np.stack([np.full(n, x0 + .02), np.full(n, y - dy), z - dz - tilt], 1), np.stack([np.full(n, x1 - .02), np.full(n, y - dy), z - dz + tilt], 1),
                      np.stack([np.full(n, x1 - .02), np.full(n, y + dy), z + dz + tilt], 1), np.stack([np.full(n, x0 + .02), np.full(n, y + dy), z + dz - tilt], 1)], 1).reshape(-1, 3)
        b.add(V, np.arange(4 * n).reshape(n, 4), 'tower_blind', None, rnd)
        for x in (x0 + .25 * w, x1 - .25 * w):
            b.box((x - .012, y - .036, zb), (x + .012, y - .033, zt), 'tower_blind', 0, None, rnd)
    else:
        a = math.radians(r.uniform(25, 75))
        n = int(w / .11)
        run = w * r.choice([1.0, 1.0, .6, .35])
        for k in range(n):
            x = x0 + (k + .5) / n * run
            e = a + r.normal(0, .06)
            c, s = .058 * math.cos(e), .058 * math.sin(e)
            b.quad((x - c, y - s, SILL + .06), (x + c, y + s, SILL + .06), (x + c, y + s, zt - .05), (x - c, y - s, zt - .05), 'tower_blind', None, rnd)


def furniture(b: MB, half: float, r: np.random.Generator, mat_: str) -> None:
    """What the high camera sees on the floor just behind the glass: desks, chairs, screens, boxes, sill clutter."""
    b.box((-half, .22, SILL - .62), (half, .62, SILL - .10), mat_, .01)                # perimeter heater casing
    top = SILL - .10                                                                  # clutter on the casing: paper stacks, plants, screens
    for k in range(int(half * 2)):
        x, y, what = r.uniform(-half + .3, half - .3), r.uniform(.36, .48), r.random()
        if what < .30:
            for q in range(r.integers(1, 5)):
                b.cbox((x, y, top + .02 + q * .04), (r.uniform(.24, .34), r.uniform(.18, .24), .036), 'tower_blind', .003, r.uniform(-12, 12))
        elif what < .42:
            b.cyl((x, y, top), (x, y, top + .17), .075, 'tower_room', 10, r2=.10)
            for q in range(14):
                a, up = r.uniform(0, 2 * np.pi), r.uniform(.25, .60)
                tip = np.array([x + .24 * np.cos(a), y + .12 * np.sin(a), top + up])
                side = np.array([-np.sin(a), np.cos(a), 0]) * .035
                mid = (tip + [x, y, top + .16]) / 2 + [0, 0, .06]
                b.quad((x, y, top + .16), mid + side, tip, mid - side, 'tower_leaf')
        elif what < .50:
            b.cbox((x, y, top + .24), (.54, .03, .34), 'tower_metal', .006, r.uniform(-15, 15))
            b.cbox((x, y, top + .04), (.06, .10, .08), 'tower_metal')
    for k in range(r.integers(1, 4)):
        x, y = r.uniform(-half + .9, half - .9), r.uniform(1.3, 3.4)
        a = r.choice([0, 90]) + r.normal(0, 3)
        M = T(x, y, 0) @ R(a)
        b.box((-.8, -.4, .72), (.8, .4, .755), 'tower_blind', .004, M)
        for sx in (-.74, .74):
            b.box((sx - .02, -.36, 0), (sx + .02, .36, .72), mat_, 0, M)
        b.box((-.3, .12, .86), (.3, .15, 1.22), 'tower_metal', 0, M)
        b.box((-.04, .13, .755), (.04, .18, .9), 'tower_metal', 0, M)
        b.box((-.2, -.2, .756), (.12, .06, .766), 'tower_blind', 0, M @ R(r.uniform(-25, 25)))
        b.cyl((M @ [.2, -.85, .42, 1])[:3], (M @ [.2, -.85, .50, 1])[:3], .26, 'tower_metal', 10)
        b.box((-.02, -1.12, .55), (.42, -1.07, 1.05), 'tower_metal', .01, M)
    if r.random() < .4:
        x = r.uniform(-half + .5, half - 1)
        for k in range(r.integers(2, 5)):
            b.cbox((x + r.uniform(-.3, .3), r.uniform(.9, 1.3), .2 + .36 * (k // 2)), (.42, .36, .34), mat_, .006, r.uniform(-30, 30))


def bay_mesh(tag: str, i: int, bay: float, lit: bool, corner: str = ''):
    """One storey x one bay: spandrel, sill, mullion + cleaning track, 2 x (casement, main light, transom lights), blinds, room.
    corner: 'host' = -Y corner bay, its room also serves the +X corner windows; 'guest' = +X corner bay, no room of its own."""
    r = rng(f'tower bay {tag} {i}')
    b = MB(f'tower bay {tag} {i}')
    c = bay / 2 - SH + .03                                          # frames run 3 cm under the fin shoulder
    low = HEAD - H                                                  # spandrel zone spans two modules; this one owns low..SILL
    # spandrel panels with joints, mid rail and flashings
    for s in (-1, 1):
        a0, a1 = sorted((s * .10, s * c))
        mid = (a0 + a1) / 2 + r.normal(0, .004)
        for u0, u1 in ((a0, mid - .008), (mid + .008, a1)):
            b.box((u0, -.035 + r.normal(0, .003), low + .09), (u1, .10, low + 1.50), 'tower_spandrel', .004)
            b.box((u0, -.035 + r.normal(0, .003), low + 1.53), (u1, .10, SILL - .09), 'tower_spandrel', .004)
    b.box((-c, -.02, low + .09), (c, .09, SILL - .09), 'tower_metal_dark')
    b.box((-c, -.075, low + 1.495), (c, .02, low + 1.535), 'tower_metal_light', .006)
    b.box((-c, -.090, SILL - .065), (c, .06, SILL), 'tower_metal_light', .008)          # sill, nosing
    b.box((-c, -.090, SILL - .115), (c, -.078, SILL - .06), 'tower_metal_light')        # drip leg
    b.box((-c, -.085, low), (c, .06, low + .075), 'tower_metal', .006)                  # head member of the storey below
    # centre mullion with stainless cleaning-cradle track and wall ties
    b.box((-.10, -.100, low), (.10, .10, HEAD), 'tower_metal', .012)
    for s in (-1, 1):
        b.box((s * .040 - .010, -.125, low), (s * .040 + .010, -.098, HEAD), 'tower_metal_light')
    for z in (-.9, 1.1, 3.1):
        b.box((-.075, -.117, z), (.075, -.097, z + .10), 'tower_metal_light', .004)
        for s in (-1, 1):
            b.cyl((s * .056, -.117, z + .05), (s * .056, -.125, z + .05), .010, 'tower_metal', 6)
    # glazing
    f, tr, cw = .055, HEAD - .70, (.62 if bay < 6.5 else .70)
    style, colour = r.integers(0, 3), r.random()
    base_drop = r.choice([0, .35, .7, 1.0], p=[.16, .16, .30, .38])
    for s in (-1, 1):
        o, inn = s * c, s * .10                                     # outer jamb, inner jamb
        xs = sorted((o, o - s * cw))
        xm = sorted((o - s * cw, inn))
        split = o - s * cw
        for x in (o, split, inn):
            b.box((x - f / 2 - (f / 2 if x == inn and s > 0 else 0), -.085, SILL), (x + f / 2, .075, HEAD), 'tower_metal', .005)
        b.box((min(split, inn), -.070, tr - .025), (max(split, inn), .06, tr + .025), 'tower_metal')
        b.box((min(split, inn), -.060, SILL), (max(split, inn), .06, SILL + .05), 'tower_metal')
        # casement by the fin
        a0, a1 = xs[0] + f / 2, xs[1] - f / 2
        if r.random() < .065:
            sash(b, a0, a1, SILL + .03, HEAD - .03, 'l' if s < 0 else 'r', r.uniform(10, 32))             # must stay behind the fin front
        else:
            pane(b, a0, a1, SILL, HEAD, r.uniform(0, .02))
        # main light + transom
        a0, a1 = xm[0] + f / 2, xm[1] - f / 2
        if r.random() < .045:
            sash(b, a0, a1, SILL + .05, tr - .025, 'top', r.uniform(2.5, 6.5))
        else:
            pane(b, a0, a1, SILL + .04, tr - .02, r.uniform(0, .02))
        if r.random() < .05:
            sash(b, a0, a1, tr + .025, HEAD - .02, 'top', r.uniform(10, 32))
        else:
            pane(b, a0, a1, tr + .02, HEAD, r.uniform(0, .02))
        # blinds: usually one setting per office, sometimes the neighbour differs
        d = base_drop if r.random() < .6 else r.choice([0, .3, .55, .85, 1.0])
        if d > 0:
            blind(b, a0, a1, r, style if r.random() < .85 else r.integers(0, 3), min(1.0, d * r.uniform(.9, 1.05)), (colour + r.normal(0, .015)) % 1)
        if r.random() < .5 and d > .5:
            blind(b, xs[0] + .05, xs[1] - .05, r, 0, min(1, d * r.uniform(.6, 1.05)), colour)
    # room
    if corner == 'guest':
        return b.mesh(f'tw_bay_{tag}_{i}')
    room = 'tower_room_lit' if lit else 'tower_room'
    e = bay / 2
    er = c - .02 + OUT['x'] if corner else e                         # stop the corner room short of the side glazing
    b.box((-e, .10, -.06), (er, 5.0, 0), room, skip='xXyYz')
    b.box((-e, .10, 4.62), (er, 5.0, 4.70), room, skip='xXyYZ')
    b.quad((-e, 5.0, 0), (er, 5.0, 0), (er, 5.0, 4.62), (-e, 5.0, 4.62), room)
    b.box((-e, .10, SILL - .12), (er, .22, SILL - .08), room)
    for s in (-1, 1)[:1 if corner else 2]:
        b.box((s * e - .35, .30, 0), (s * e + .35, 1.0, 4.62), room)                    # perimeter column
        if r.random() < .45:
            b.box((s * e - .04, 1.0, 0), (s * e + .04, 5.0, 4.62), room)                # partition
    if r.random() < .5:
        b.box((-.04, 1.6, 0), (.04, 5.0, r.choice([1.5, 4.62])), room)
    furniture(b, c - .2, r, room)
    for x in (-e * .5, e * .5):
        for y in (1.3, 3.1):
            b.box((x - .6, y - .15, 4.585), (x + .6, y + .15, 4.615), 'tower_lamp' if lit else 'tower_room')
    return b.mesh(f'tw_bay_{tag}_{i}')


# ---------------------------------------------------------------- crown
def ledge_mesh(tag: str, i: int, bay: float):
    r = rng(f'tower ledge {tag} {i}')
    b = MB(f'tower ledge {tag} {i}')
    c = bay / 2 - .39
    z0, z1, o = Z_LEDGE, Z_LOUV0, OUT[tag]
    prof = [(-.56, z0 + .03), (-.60, z0 + .07), (-.60, z1 - .10), (-.565, z1 - .065), (.35, z1), (.35, z0 + .25), (-.20, z0 + .25), (-.20, z0 + .03)]
    j = r.uniform(-.02, .02)
    for u0, u1 in ((-c, j - .011), (j + .011, c)):
        n = len(prof)
        V = np.array([[u, y, z] for u in (u0, u1) for y, z in prof])
        k = np.arange(n)
        q = (k + 1) % n
        rn = r.random()
        b.add(V, np.stack([k, q, q + n, k + n], 1)[:, ::-1], PALE, None, rn)
        b.add(V, np.arange(n)[None], PALE, None, rn)
        b.add(V, (np.arange(n)[::-1] + n)[None], PALE, None, rn)
    head = z0 - H + HEAD                                                                # spandrel strip over the top storey's windows
    for s in (-1, 1):
        u0, u1 = sorted((s * .10, s * c))
        um = (u0 + u1) / 2
        for p0, p1 in ((u0, um - .008), (um + .008, u1)):
            b.box((p0, -.035 - o, head + .09), (p1, .10 - o, z0 + .05), 'tower_spandrel', .004)
    b.box((-c, -.02 - o, head), (c, .12 - o, z0 + .05), 'tower_metal_dark')
    b.box((-c, -.085 - o, head), (c, .06 - o, head + .075), 'tower_metal', .006)
    b.box((-.10, -.100 - o, head), (.10, .10 - o, z0 + .02), 'tower_metal', .012)
    b.box((-c, -.06 - o, z0 - .05), (c, .30, z0 + .24), 'tower_metal_dark')                     # dark shadow-gap closer under the ledge
    b.box((-c, -.10, z1 - .06), (c, -.085, z1 + .16), 'tower_metal_light')              # upstand flashing at the louvre foot
    for u in np.arange(-c + .4, c - .2, .62):
        b.cyl((u, -.10, z1 + .10), (u, -.108, z1 + .10), .014, 'tower_metal', 6)
    for u in (-c * .52, c * .52):                                                       # cradle tie-back eyes
        b.cyl((u, -.60, z0 + .38), (u, -.655, z0 + .38), .045, 'tower_metal_light', 10)
        b.tube([(u - .04, -.65, z0 + .38), (u - .04, -.74, z0 + .36), (u + .04, -.74, z0 + .36), (u + .04, -.65, z0 + .38)], .010, 'tower_metal_light', 6, .03)
    return b.mesh(f'tw_ledge_{tag}_{i}')


def louvre_mesh(tag: str, i: int, bay: float):
    """Plant-room louvre bank: frame, 25 real blades with a hooked rear lip, rear stanchions, access door in some."""
    r = rng(f'tower louvre {tag} {i}')
    b = MB(f'tower louvre {tag} {i}')
    c = bay / 2 - SH + .02
    z0, z1 = Z_LOUV0 + .02, Z_LOUV1
    b.box((-c, -.06, z0), (c, .20, z0 + .10), 'tower_louvre', .008)
    b.box((-c, -.06, z1 - .09), (c, .20, z1), 'tower_louvre', .008)
    for s in (-1, 1):
        b.box((s * c - .05, -.08, z0), (s * c + .05, .20, z1), 'tower_louvre', .008)
    n = 25
    pitch = (z1 - z0 - .19) / n
    d, t = .065, .010
    door = (c * .28, c * .28 + .95, ROOF_Z + .1, ROOF_Z + 2.2) if i == 1 else None
    for side in (0, 1):                                             # blades break at the centre stanchion
        u0, u1 = ((-c + .04, 0), (0, c - .04))[side]
        tone = .5 + r.uniform(-.12, .12)
        for k in range(n):
            z = z0 + .10 + (k + .5) * pitch + r.normal(0, .0025)
            ang = 60 + r.normal(0, 1.3)
            roll = r.normal(0, .035)
            if r.random() < .035:                                   # knocked or slipped blade
                ang += r.uniform(-28, 22)
                roll = r.uniform(-.5, .5)
            if r.random() < .005:                                   # one fixing gone: the blade hangs from its other end
                roll, ang = 2.6, ang + 12
            rn = float(np.clip(tone + r.normal(0, .12), 0, 1))
            runs = [(u0, u1)] if door is None or side == 0 or not door[2] - .08 < z < door[3] + .08 else [(u0, door[0] + .03), (door[1] - .03, u1)]
            for a, e in runs:                                       # blades stop either side of the access door
                M = T((a + e) / 2, .02, z) @ R(roll, 'y') @ R(ang, 'x')
                hw = (e - a) / 2
                b.box((-hw, -d, -t / 2), (hw, d, t / 2), 'tower_louvre', 0, M, rn)
                b.box((-hw, -d, -t / 2 - .028), (hw, -d + .008, t / 2), 'tower_louvre', 0, M, rn)  # dropped front lip
    for u in (-c / 2, 0, c / 2):
        b.box((u - .03, .165, z0), (u + .03, .26, z1), 'tower_metal_dark')
    if door:                                                        # hinged access door: frame, sheet leaf with pressed ribs, stay
        u0, u1, a0, a1 = door
        b.box((u0 + .05, -.085, a0 + .05), (u1 - .05, -.065, a1 - .05), 'tower_louvre', 0, None, .12)
        for z in np.linspace(a0 + .24, a1 - .24, 9):
            b.box((u0 + .14, -.100, z - .022), (u1 - .14, -.083, z + .022), 'tower_louvre', .006, None, .2)
        b.beam((u1 - .10, -.10, a1 - .10), (u1 - .42, -.10, a1 - .05), .018, .018, 'tower_metal_light')
        for lo, hi in (((u0, -.12, a0), (u0 + .07, -.02, a1)), ((u1 - .07, -.12, a0), (u1, -.02, a1)), ((u0, -.12, a1 - .07), (u1, -.02, a1)), ((u0, -.12, a0), (u1, -.02, a0 + .07))):
            b.box(lo, hi, 'tower_louvre', .008)
        for z in (a0 + .3, a1 - .4):
            b.cyl((u0, -.13, z), (u0, -.13, z + .12), .018, 'tower_metal_light', 8)
        b.box((u1 - .06, -.16, (a0 + a1) / 2 - .09), (u1 - .03, -.12, (a0 + a1) / 2 + .09), 'tower_metal_light')
    return b.mesh(f'tw_louvre_{tag}_{i}')


def fascia_mesh(tag: str, i: int, bay: float):
    """Parapet beam above the louvres, with coping, gutter slot between the two rails, joints and scupper."""
    r = rng(f'tower fascia {tag} {i}')
    b = MB(f'tower fascia {tag} {i}')
    c = bay / 2 - .385
    j = r.uniform(-.02, .02)
    for u0, u1 in ((-c, j - .010), (j + .010, c)):
        off = r.normal(0, .004)
        b.box((u0, -.66 + off, Z_LOUV1), (u1, .48, Z_TOP - .14), CON, .022)
        b.box((u0, -.70 + off, Z_TOP - .13), (u1, .52, Z_TOP), PALE, .02)
    b.box((-c, -.60, Z_LOUV1 + .05), (c, .42, Z_TOP - .05), 'tower_metal_dark')        # dark joint backing
    b.box((-c, -.64, Z_LOUV1 - .03), (c, -.52, Z_LOUV1 + .0), 'tower_metal_light')     # drip angle
    b.box((-c, -.27, Z_TOP + .001), (c, -.13, Z_TOP + .02), 'tower_metal_dark')        # dark gutter strip between rails
    if i == 0:
        b.box((c * .5 - .12, -.80, Z_TOP - .52), (c * .5 + .12, -.64, Z_TOP - .44), 'tower_metal_light')
        b.box((c * .5 - .15, -.672, Z_TOP - .56), (c * .5 + .15, -.655, Z_TOP - .28), 'tower_metal')
    return b.mesh(f'tw_fascia_{tag}_{i}')


def rail_mesh(tag: str, bay: float, i: int):
    """Double tubular rail between two blocks: tubes, saddles, couplers, a strapped cable."""
    r = rng(f'tower rail {tag} {i}')
    b = MB(f'tower rail {tag} {i}')
    e = bay / 2 - .46
    for y in (-.46, -.02):
        b.cyl((-e, y, RAIL_Z), (e, y, RAIL_Z), .098, 'tower_rail', 18)
        for u in (-e * .62, 0, e * .62):
            b.box((u - .045, y - .05, Z_TOP), (u + .045, y + .05, RAIL_Z - .05), 'tower_rail', .006)
            b.box((u - .07, y - .10, Z_TOP), (u + .07, y + .10, Z_TOP + .025), 'tower_rail', .004)
        u = r.uniform(-.7, .7) * e
        b.cyl((u - .07, y, RAIL_Z), (u + .07, y, RAIL_Z), .110, 'tower_rail', 18)
    u = np.linspace(-e, e, 12)
    b.tube(np.c_[u, .16 + r.normal(0, .02, 12), np.full(12, Z_TOP + .022)], .016, 'rubber_black', 6)
    return b.mesh(f'tw_rail_{tag}_{i}')


def block_mesh(i: int):
    """Rail block at every fin head."""
    b = MB(f'tower block {i}')
    z0, z1 = Z_TOP, 126.86
    b.box((-.50, -.86, z0), (.50, .20, z1 - .04), 'tower_rail', .03)
    b.box((-.54, -.90, z1 - .05), (.54, .24, z1), 'tower_rail', .014)
    for x in (-.36, .36):
        for y in (-.72, .06):
            b.cyl((x, y, z1), (x, y, z1 + .025), .028, 'tower_metal_light', 6, smooth=False)
    if i == 1:                                                      # lightning finial + downlead
        b.cyl((0, -.32, z1), (0, -.32, z1 + .06), .07, 'tower_metal_light', 12)
        b.cyl((0, -.32, z1 + .05), (0, -.32, z1 + .95), .012, 'tower_metal_light', 8, r2=.004)
        b.tube([(0, -.32, z1 + .03), (.3, -.34, z1 + .02), (.55, -.30, z1 + .01), (.58, -.24, Z_TOP + .05)], .008, 'tower_metal_light', 6)
    return b.mesh(f'tw_block_{i}')


def inner_mesh(tag: str, i: int, bay: float, cut: int = 0):
    """Roof-well side of the parapet: stub columns, rails, ribbed wall panels (some missing so the sun reaches the louvres).
    cut: -1 / +1 = the low / high end runs into a building corner; stop there (a bay is wider than the corner leaves)."""
    r = rng(f'tower inner {tag} {i}')
    b = MB(f'tower inner {tag} {i}')
    e = bay / 2
    z0, z1 = ROOF_Z, Z_LOUV1
    lo, hi = -e + (1.30 if cut < 0 else 0), e - (1.30 if cut > 0 else 0)
    if cut >= 0:
        b.box((-e - .44, .46, z1 - .02), (-e + .44, .80, Z_TOP - .01), CON, .02)
        b.box((-e - .24, .46, z0), (-e + .24, .94, z1 + 1.3), CON, .02)                # stub column
        b.box((-e - .32, .42, z0), (-e + .32, 1.02, z0 + .18), CON, .015)
    for z in (z0 + 1.15, z0 + 2.35, z1 - .12):                                          # girts
        b.box((max(lo, -e + .24), .70, z - .06), (min(hi, e - .24), .86, z + .06), 'tower_metal_dark')
    b.box((lo, .86, z0), (hi, 1.03, z0 + .34), CON, .012)                              # kerb
    b.box((lo, .80, z0 + .30), (hi, 1.045, z0 + .345), 'tower_metal_light')             # flashing over the kerb
    n = 6
    w = bay / n
    gone = {0: (), 1: (3,), 2: (1, 2), 3: (0, 1, 2, 3, 4)}[i]
    for k in range(n):
        if k in gone:
            continue
        a, a1 = max(lo, -e + k * w), min(hi, -e + (k + 1) * w)
        rn = r.random()
        if a1 - a < .25:
            continue
        b.box((a + .006, .868, z0 + .35), (a1 - .006, .885, z1 + .1), 'tower_panel', 0, None, rn)
        for q in range(5):                                                              # trapezoidal ribs
            x = -e + k * w + (q + .5) * w / 5
            if not a + .06 < x < a1 - .06:
                continue
            b.prism([(x - .05, .885), (x + .05, .885), (x + .028, .925), (x - .028, .925)], z0 + .36, z1 + .08, 'tower_panel', rnd=rn)
    b.box((lo, .48, z1 - .02), (hi, .96, z1 + .10), 'tower_metal_dark')
    return b.mesh(f'tw_inner_{tag}_{i}')


def grating_mesh(tag: str, bay: float):
    """Galvanised walkway on sleepers along the foot of the inner wall."""
    b = MB(f'tower grating {tag}')
    e, y0, y1, z = bay / 2, WALL_IN + .03, WALL_IN + WALK, ROOF_Z + .22
    for y in np.arange(y0 + .02, y1, .042):
        b.box((-e, y - .0025, z - .035), (e, y + .0025, z), 'metal_galv_dirty')
    for x in np.arange(-e + .05, e, .11):
        b.box((x - .003, y0, z - .012), (x + .003, y1, z - .002), 'metal_galv_dirty')
    for y in (y0, y1):
        b.box((-e, y - .012, z - .06), (e, y + .012, z + .004), 'metal_galv_dirty')
    for x in np.arange(-e + .5, e, 1.3):
        b.box((x - .06, y0, ROOF_Z), (x + .06, y1, z - .06), 'rubber_black', .01)
    return b.mesh(f'tw_grating_{tag}')


# ---------------------------------------------------------------- lobby
def lobby_mesh(tag: str, i: int, bay: float):
    """Recessed double-height glass lobby under the fins."""
    r = rng(f'tower lobby {tag} {i}')
    b = MB(f'tower lobby {tag} {i}')
    e, y, zt = bay / 2, 4.2, Z_LOBBY - .35
    n = 5
    for k in range(n):                                              # soffit boards with joints, downlights
        for q in range(3):
            x0, y0 = -e + k * bay / n, .12 + q * 1.38
            b.box((x0 + .012, y0 + .012, zt), (x0 + bay / n - .012, y0 + 1.37, zt + .05), PALE, skip='Z')
    b.box((-e, .05, zt + .04), (e, 4.3, Z_LOBBY - .1), 'tower_metal_dark')
    for x in (-e * .6, 0, e * .6):
        b.cyl((x, 1.5, zt - .004), (x, 1.5, zt + .01), .13, 'tower_lobby_lamp', 14)
        b.ring((x, 1.5, zt - .02), .17, .13, .03, 'tower_metal_light', 14)
    b.box((-e, -OUT[tag] - .13, Z_LOBBY - .45), (e, .12, Z_LOBBY + .10), CON, .02)                # edge beam between the columns
    b.box((-e, -.1, -.02), (e, 9.5, .03), 'tower_granite', skip='xXz')
    for x in np.arange(-e + bay / 8, e, bay / 4):
        b.box((x - .006, -.1, .03), (x + .006, 4.1, .0325), 'tower_metal')
    for q in range(4):
        b.box((-e, .9 + q * 1.1, .03), (e, .912 + q * 1.1, .0325), 'tower_metal')
    m = 4
    door = i == 1
    for k in range(m + 1):
        x = -e + k * bay / m
        b.box((x - .04, y - .12, .03), (x + .04, y + .14, zt), 'tower_metal', .008)
    for z in (.12, 2.75, 5.8, zt - .06):
        b.box((-e, y - .05, z - .045), (e, y + .07, z + .045), 'tower_metal')
    for k in range(m):
        x0, x1 = -e + k * bay / m + .04, -e + (k + 1) * bay / m - .04
        for z0, z1 in ((.16, 2.7), (2.8, 5.75), (5.85, zt - .1)):
            pane(b, x0, x1, z0, z1, y + r.uniform(0, .01))
        if door and 0 < k < 3:
            mx = (x0 + x1) / 2
            b.box((mx - .05, y - .07, .05), (mx + .05, y + .03, 2.7), 'tower_metal_light')
            for s in (-1, 1):
                b.cyl((mx + s * .12, y - .14, .75), (mx + s * .12, y - .14, 1.95), .018, 'tower_metal_light', 8)
                for z in (.85, 1.85):
                    b.cyl((mx + s * .12, y - .14, z), (mx + s * .12, y - .02, z), .012, 'tower_metal_light', 6)
    b.quad((-e, 9.5, 0), (e, 9.5, 0), (e, 9.5, zt), (-e, 9.5, zt), 'tower_room_lit')
    b.box((-e, y + .2, zt - .02), (e, 9.5, zt), 'tower_room_lit', skip='xXyYZ')
    b.box((-e * .55, 8.9, .03), (e * .55, 9.4, 4.2), 'tower_granite', .02)
    if i == 2:
        b.box((-1.6, 6.6, .03), (1.6, 7.3, 1.12), 'tower_granite', .02)
        b.box((-1.7, 6.5, 1.12), (1.7, 7.4, 1.17), 'tower_metal_light', .01)
    for x in (-e * .5, e * .5):
        b.cyl((x, 6.6, zt - .03), (x, 6.6, zt - .02), .22, 'tower_lobby_lamp', 14)
    return b.mesh(f'tw_lobby_{tag}_{i}')


# ---------------------------------------------------------------- maintenance kit
def davit_rail(coll) -> None:
    """Stainless cradle rail clamped along the ledge over two and a half bays, with two trolleys."""
    b = MB('tower davit')
    x, z, y0, y1 = X1 + .17, 116.40, -84.6, -69.6
    b.cyl((x, y0, z), (x, y1, z), .085, 'tower_chrome', 20)
    for y in (y0, y1):
        b.cyl((x, y - .03, z), (x, y + .03, z), .12, 'tower_metal_dark', 16)
    for y in np.linspace(y0 + .5, y1 - .5, 5):
        b.box((GX + .55, y - .07, z - .16), (x + .10, y + .07, z - .09), 'tower_metal_dark', .01)
        b.box((GX + .57, y - .11, z - .30), (GX + .64, y + .11, z + .26), 'tower_metal_dark', .008)
        b.cyl((x, y - .085, z), (x, y + .085, z), .118, 'tower_metal_dark', 16)
        for dz in (-.22, .18):
            b.cyl((GX + .64, y + .06, z + dz), (GX + .675, y + .06, z + dz), .022, 'tower_metal_light', 6)
    for y in (-78.9, -75.5):
        b.box((x - .12, y - .20, z - .36), (x + .16, y + .20, z + .14), 'tower_metal_dark', .02)
        b.cyl((x + .02, y - .24, z - .22), (x + .02, y + .24, z - .22), .10, 'tower_metal_dark', 14)
    b.obj('tw_davit', coll)


def gondola(coll, z: float = 110.3) -> None:
    """Suspended window-cleaning cradle on two ledge davits, parked high up inside one bay between two fins."""
    b = MB('tower gondola')
    x0, x1, y0, y1 = X1 + .12, X1 + .86, -106.0, -101.2
    for x in (x0, x1):
        for dz in (.06, .55, 1.08):
            b.cyl((x, y0, z + dz), (x, y1, z + dz), .022, 'metal_grey', 10)
        for y in np.linspace(y0, y1, 7):
            b.cyl((x, y, z), (x, y, z + 1.08), .018, 'metal_grey', 8)
        ys = np.linspace(y0, y1, 7)
        for k in range(6):
            b.cyl((x, ys[k], z + (.06 if k % 2 else .55)), (x, ys[k + 1], z + (.55 if k % 2 else .06)), .010, 'metal_grey', 6)
    for y in (y0, y1):
        for dz in (.06, .55, 1.08):
            b.cyl((x0, y, z + dz), (x1, y, z + dz), .022, 'metal_grey', 10)
    for y in np.arange(y0 + .05, y1, .115):
        b.box((x0, y, z - .02), (x1, y + .10, z + .012), 'metal_grey', 0)
    b.box((x1 + .02, y0, z - .02), (x1 + .03, y1, z + .16), 'metal_grey')
    for y in (y0 + .7, y1 - .7):
        b.box((GX + .30, y - .05, 116.40), (X1 + .34, y + .05, 116.50), 'tower_metal_dark', .01)          # davit arm cast into the ledge
        b.beam((GX + .62, y, 116.12), (X1 + .22, y, 116.41), .05, .05, 'tower_metal_dark')
        b.box((x0 + .12, y - .18, z + .95), (x0 + .52, y + .18, z + 1.55), 'metal_dark', .03)
        b.cyl((x0 + .32, y - .22, z + 1.2), (x0 + .32, y + .22, z + 1.2), .13, 'tower_metal', 14)
        b.tube([(x0, y, z), (x0, y, z + 1.75), (x1, y, z + 1.75), (x1, y, z)], .028, 'metal_grey', 8, .12)
        b.cyl((X1 + .19, y, z + 1.5), (X1 + .19, y, 116.42), .011, 'tower_metal', 6)
        b.cyl((X1 + .27, y + .05, z + 1.5), (X1 + .27, y + .05, 116.42), .008, 'rubber_black', 6)
    for y, c in ((y0 + 1.7, 'metal_dark'), (y0 + 3.0, 'plastic_white'), (y0 + 2.4, 'tower_metal')):
        b.cyl((x1 - .22, y, z + .015), (x1 - .22, y, z + .30), .13, c, 14, r2=.155)
    for y in (y0 + .2, y1 - .2):                                    # foam rollers against the window frames
        xr = GX + OUT['x'] + .19
        b.cyl((xr, y - .12, z + .35), (xr, y + .12, z + .35), .07, 'rubber_black', 12)
        b.beam((x0, y, z + .35), (xr, y, z + .35), .03, .03, 'metal_grey')
    b.obj('tw_gondola', coll)


# ---------------------------------------------------------------- static parts
def static_parts(coll) -> None:
    b = MB('tower static')
    d = 5.1
    ix0, iy0, ix1, iy1 = X0 + PROUD + .3, GY + d, GX - d, Y1 - PROUD - .3
    b.box((ix0, iy0, Z_LOBBY), (ix1, iy1, ROOF_Z - .4), 'interior_dark')                # core mass behind the offices
    b.box((ix0, iy0 + 4.5, 0), (ix1 - 4.5, iy1, Z_LOBBY), 'interior_dark')
    x0, y0, x1, y1 = ROOF_RECT
    b.box((x0 - .9, y0 - .9, ROOF_Z - .45), (x1 + .9, y1 + .9, ROOF_Z), 'roof_membrane_grey')
    b.box((GX - .85, GY + .2, Z_LOUV0 - .2), (GX - .80, Y1 - PROUD, ROOF_Z - .4), 'interior_dark')   # plenum backing under the roof
    b.box((X0 + PROUD, GY + .80, Z_LOUV0 - .2), (GX - .2, GY + .85, ROOF_Z - .4), 'interior_dark')
    b.box((GX - 5.2, GY + .3, Z_LEDGE - .05), (GX + OUT['x'] - .05, Y1 - PROUD, Z_LEDGE + .1), 'interior_dark')  # floor over the top storey
    b.box((X0 + PROUD, GY - OUT['y'] + .05, Z_LEDGE - .05), (GX - .3, GY + 5.2, Z_LEDGE + .1), 'interior_dark')
    # plain west and north walls: concrete with strip windows
    for lo, hi in (((X0 + PROUD, GY, 0), (X0 + PROUD + .3, Y1 - PROUD, Z_LOUV1)), ((X0 + PROUD, Y1 - PROUD - .3, 0), (GX, Y1 - PROUD, Z_LOUV1))):
        b.box(lo, hi, CON)
    for k in range(NF):
        z = Z_LOBBY + k * H
        b.box((X0 + PROUD - .03, GY + .5, z + SILL), (X0 + PROUD + .02, Y1 - PROUD - .5, z + HEAD), 'tower_spandrel')
        b.box((X0 + PROUD + .5, Y1 - PROUD - .02, z + SILL), (GX - .5, Y1 - PROUD + .03, z + HEAD), 'tower_spandrel')
    b.box((X0 + .25, GY, Z_LOUV1), (X0 + PROUD + .5, Y1 - PROUD, Z_TOP), CON, .02)
    b.box((X0 + PROUD, Y1 - PROUD - .5, Z_LOUV1), (GX, Y1 - .25, Z_TOP), CON, .02)
    b.obj('tw_static', coll)


# ---------------------------------------------------------------- weathering
def drip_mesh(i: int, kind: str):
    b = MB(f'tower drip {i}')
    b.quad((-.5, 0, -1), (.5, 0, -1), (.5, 0, 0), (-.5, 0, 0), kind, 'unit')
    return b.mesh(f'tw_drip_{i}')


def drips(coll, fins: list) -> None:
    """Alpha stain cards hung 6 mm off the concrete: below the ledge joints, lift joints, rail blocks and scuppers."""
    r = rng('tower drips')
    M, w = [], []

    def card(frame_: np.ndarray, u: float, y: float, z: float, wide: float, tall: float, kind: int = 0) -> None:
        M.append(frame_ @ T(u, y, z) @ S(wide, 1, tall))
        w.append(kind)
    for fr, side in fins:                                           # fr places a fin centre at z=0
        card(fr, 0, -.9075, Z_TOP - .02, .64, r.uniform(1.6, 5.5))
        for k in range(NF + 2):
            z = Z_LOBBY + k * H
            if r.random() < .62:
                card(fr, r.uniform(-.03, .03), -.9075, z - .01, r.uniform(.3, .62), r.uniform(.8, 4.6), int(r.random() < .10))
        for k in range(10):                                         # fin flanks, the side the camera sees
            z = r.uniform(20, Z_TOP)
            s = side
            card(fr @ T(s * .3825, -.757, z) @ R(s * 90), 0, 0, 0, r.uniform(.09, .18), r.uniform(1.2, 5), int(r.random() < .08))
    for frame_fn, cs, bay in ((east, CX, BX), (south, CY, BY)):
        for c in cs:
            for k in range(3):                                      # fascia: from the coping joint and at random
                card(frame_fn(c), r.uniform(-.40, .40) * bay, -.675, Z_TOP - .13, r.uniform(.35, 1.3), r.uniform(.6, 1.4), int(r.random() < .15))
            card(frame_fn(c), 0, -.675, Z_TOP - .13, .5, 1.4)
            for k in range(3):
                card(frame_fn(c), r.uniform(-.38, .38) * bay, -.607, Z_LOUV0 - .11, r.uniform(.3, 1.4), r.uniform(.25, .52), int(r.random() < .2))
    instances('tw_drips', [drip_mesh(0, 'tower_drip'), drip_mesh(1, 'tower_drip_rust')], M, coll, w)


# ---------------------------------------------------------------- assembly
def office_variants(n_col: int, n_var: int, n_lit: int, r: np.random.Generator) -> np.ndarray:
    """Variant per [storey, bay]: lit rooms come in runs along a floor, never the same module next to itself."""
    out = np.zeros((NF, n_col), int)
    for k in range(NF):
        lit_floor = r.random() < .30
        for c in range(n_col):
            pool = np.arange(n_lit) if r.random() < (.72 if lit_floor else .10) else np.arange(n_lit, n_var)
            bad = {out[k, c - 1] if c else -1, out[k - 1, c] if k else -1}
            out[k, c] = r.choice([p for p in pool if p not in bad])
    return out


def build() -> None:
    coll = collection('tower')
    r = rng('tower build')
    static_parts(coll)
    # offices
    nv, nl = 26, 8
    for tag, bay, frame_fn, cs in (('x', BX, east, CX), ('y', BY, south, CY)):
        meshes = [bay_mesh(tag, i, bay, i < nl) for i in range(nv)]
        meshes += [bay_mesh(tag, nv + i, bay, i == 0, 'guest' if tag == 'x' else 'host') for i in range(7)]
        grid_ = office_variants(len(cs), nv, nl, r)
        grid_[:, 0] = nv + (np.arange(NF) * 3 + 2) % 7
        mats = [frame_fn(c, Z_LOBBY + k * H, OUT[tag]) for k in range(NF) for c in cs]
        instances(f'tw_offices_{tag}', meshes, mats, coll, grid_.ravel())
        here = [frame_fn(c) for c in cs]
        n = len(cs)
        instances(f'tw_ledge_{tag}', [ledge_mesh(tag, i, bay) for i in range(4)], here, coll)
        instances(f'tw_louvre_{tag}', [louvre_mesh(tag, i, bay) for i in range(9)], here, coll, [(k * 4 + 2) % 9 for k in range(n)])
        instances(f'tw_fascia_{tag}', [fascia_mesh(tag, i, bay) for i in range(4)], here, coll, [(k * 3 + 1) % 4 for k in range(n)])
        instances(f'tw_rail_{tag}', [rail_mesh(tag, bay, i) for i in range(3)], here, coll)
        which = [2 if k == 0 else 3 if k == 1 else int(r.choice([0, 0, 0, 1, 2])) for k in range(n)]
        which[0] = 4                                                # the first bay meets the south-east corner
        instances(f'tw_inner_{tag}', [inner_mesh(tag, i, bay) for i in range(4)] + [inner_mesh(tag, 2, bay, -1 if tag == 'x' else 1)], here, coll, which)
        back = [west(y) for y in cs] if tag == 'x' else [north(x) for x in cs]
        which = rng(f'tw_inner_back_{tag}').integers(0, 3, n)
        which[0] = 3                                                # and on the west / north walls the first bay meets the next corner
        instances(f'tw_inner_back_{tag}', [inner_mesh(f'{tag}b', i, bay) for i in range(3)] + [inner_mesh(f'{tag}b', 1, bay, 1 if tag == 'x' else -1)], back, coll, which)
        instances(f'tw_rail_back_{tag}', [rail_mesh(f'{tag}b', bay, i) for i in range(2)], back, coll)
        instances(f'tw_grating_{tag}', [grating_mesh(tag, bay)], here[1:-1], coll)
        instances(f'tw_lobby_{tag}', [lobby_mesh(tag, i, bay) for i in range(3)], here, coll, [(k + 1) % 3 for k in range(n)])
    # fins, full height on all four sides (west and north only matter for silhouette, shadow and reflection)
    seen = [(east(y), -1) for y in FIN_Y] + [(south(x), 1) for x in FIN_X]
    hidden = [west(y) for y in FIN_Y] + [north(x) for x in FIN_X]
    lifts = [T(0, 0, Z_LOBBY + k * H) for k in range(NF)]
    top_h = (Z_TOP - Z_LEDGE) / 2
    lifts += [T(0, 0, Z_LEDGE + k * top_h) @ S(1, 1, top_h / H) for k in range(2)]
    every = [f for f, _ in seen] + hidden
    instances('tw_fins', [fin_mesh(i) for i in range(9)], [f @ z for f in every for z in lifts], coll)
    instances('tw_columns', [column_mesh(i) for i in range(3)], every, coll)
    instances('tw_blocks', [block_mesh(i) for i in range(2)], every, coll, [int(k % 4 == 1) for k in range(len(every))])
    # corner piers
    down = [T(0, 0, Z_LOBBY - H), T(0, 0, 0) @ S(1, 1, (Z_LOBBY - H) / H)]
    for sx, sy, x, y in ((1, 1, X1, Y0), (1, -1, X1, Y1), (-1, 1, X0, Y0), (-1, -1, X0, Y1)):
        instances(f'tw_pier_{sx}_{sy}', [pier_mesh(i, sx, sy) for i in range(5)], [T(x, y) @ z for z in lifts + down], coll)
        b = MB(f'tower pier cap {sx} {sy}')
        a, c = sorted((x + sx * .02, x - sx * 1.32))
        e, f = sorted((y - sy * .02, y + sy * 1.32))
        b.box((a + .04, e + .04, Z_TOP), (c - .04, f - .04, 126.82), 'tower_rail', .03)
        b.box((a, e, 126.81), (c, f, 126.86), 'tower_rail', .014)
        b.cyl(((a + c) / 2, (e + f) / 2, 126.86), ((a + c) / 2, (e + f) / 2, 127.9), .013, 'tower_metal_light', 8, r2=.004)
        b.cyl(((a + c) / 2, (e + f) / 2, 126.86), ((a + c) / 2, (e + f) / 2, 126.93), .08, 'tower_metal_light', 12)
        b.obj(f'tw_pier_cap_{sx}_{sy}', coll)
    drips(coll, seen)
    davit_rail(coll)
    gondola(coll)
