"""TRIPLE: 1920s tan-brick loft building with the wrap-around burger ad (x 14.6..46.7, y 8.5..28.6, z 66.5) and its sister building behind it (y 31.8..60).
Public: build(), facade(b, inst, m, W, z0, z1, bays, floors, ...) -> appends window matrices to inst."""
from assets import kit_roof as K
from assets.mid import parapet, roof_sheets
from assets.signs import panel, storefront, catwalk, WALL_S, WALL_W
from lib.core import *

BR, BB, LS, WHT, GLV, DRK = 'brick_loft', 'brick_loft_dark', 'limestone', 'metal_white', 'metal_galv', 'metal_dark'
X0, X1, Y0, Y1, ZT = 14.6, 46.7, 8.5, 28.6, 66.5
AY, AX, AZ0, AZ1 = 7.2, 13.0, 14.3, 41.5                # ad planes and heights
PITCH, WTOP = 5.22, 64.55
SW = 2.5                                                # south windows: two thirds of a bay, wide brick piers between
AC_CELLS = {(2, 0), (4, 0), (5, 1), (6, 1), (2, 2), (1, 3), (4, 3), (5, 3), (7, 3)}      # (column, row) of the AC boxes, read off refs/graded_end.png


# ------------------------------------------------------------------ windows
def window(seed, w, h, blind=False, cols=3, ac=False, drawn=None, big=1.0):
    """steel loft sash: brick reveal, stone sill, frame, muntins, one pane per light, one vent leaf ajar. Origin = bottom centre on the wall plane, faces -Y.
    drawn = per column, how far the shade is pulled down (0 open .. 1 shut); big = AC box scale"""
    b = MB(f'win{seed}{w}{h}'); r = rng(f'w{seed}'); D = .34; s = 'loft_sash' if seed % 4 else 'metal_green'; gl = 'blind_tan' if blind else 'glass_window'; rw = r.random()
    b.box((-w/2-.16, -.10, -.16), (w/2+.16, D, 0), LS, .02); b.box((-w/2-.10, -.03, h), (w/2+.10, .02, h+.28), BB if not blind else BR, .01)
    for x0, x1 in ((-w/2, -w/2+.08), (w/2-.08, w/2)): b.box((x0, D-.12, 0), (x1, D, h), s, .008)
    for z in (0, h-.08): b.box((-w/2, D-.12, z), (w/2, D, z+.08), s, .008)
    zs = [.08, h*.36, h*.69, h-.08]; cw = (w-.16)/cols
    for z in zs[1:3]: b.box((-w/2+.08, D-.11, z-.03), (w/2-.08, D-.02, z+.03), s)
    for k in range(1, cols): b.box((-w/2+.08+k*cw-.035, D-.12, .08), (-w/2+.08+k*cw+.035, D-.01, h-.08), s, .006)
    op = r.integers(0, cols*3) if r.random() < .6 else -1; blank = r.integers(0, cols*3) if r.random() < .35 else -1
    for k in range(cols):
        for j in range(3):
            x, e, z, t = -w/2+.08+k*cw+.035, -w/2+.08+(k+1)*cw-.035, zs[j]+.03, zs[j+1]-.03; i = k*3+j; tilt = .16 if i == op and not blind else 0
            m = 'metal_galv' if i == blank else gl; zc = h*(1-drawn[k % len(drawn)]) if drawn else None
            if zc is not None and i != blank and zc > z:                                     # shade stops above or inside this light: dark room below it
                zc = min(zc, t); tilt = 0; b.quad((x, D-.05, z), (e, D-.05, z), (e, D-.05, zc), (x, D-.05, zc), 'glass_window', rnd=rw)
                if zc < t: b.quad((x, D-.05, zc), (e, D-.05, zc), (e, D-.05, t), (x, D-.05, t), gl, rnd=(rw+.13*k) % 1); b.box((x, D-.075, zc-.025), (e, D-.052, zc+.012), 'wood_plank')
            else: b.quad((x, D-.05-tilt, z), (e, D-.05-tilt, z), (e, D-.05, t), (x, D-.05, t), m, rnd=(rw+(.13*k if drawn else 0)) % 1)
            b.box(((x+e)/2-.012, D-.065, z), ((x+e)/2+.012, D-.035, t), s) if i != blank and not tilt else None
            if tilt: [b.beam((q, D-.05, t), (q, D-.05-tilt, z), .03, .03, s) for q in (x, e)]
    if ac:
        W_, H_ = .78*big, .58*big; x = r.uniform(-w/2+.15, w/2-.2-W_); z = zs[1]+.03 if r.random() < .6 else .06; b.box((x, -.42, z+.02), (x+W_, D-.06, z+.02+H_), WHT, .025); b.box((x+.05, -.43, z+.07), (x+W_-.05, -.42, z+H_-.03), 'metal_galv_dirty'); [b.box((x+.06, -.445, z+.10+q*.07*big), (x+W_-.06, -.43, z+.13+q*.07*big), 'metal_white') for q in range(6)]
        b.box((x-.10, D-.09, z), (x+W_+.10, D-.055, z+H_+.16), 'plastic_white'); b.beam((x+.1, -.35, z), (x+.1, .0, z-.35), .03, .03, DRK); b.beam((x+W_-.1, -.35, z), (x+W_-.1, .0, z-.35), .03, .03, DRK)
    return b.mesh(f'lw_{seed}_{int(w*100)}')


def facade(b, inst, m, W, z0, z1, xs, w, h, wtops, seed=0, brick=BR, kinds=None, pier=.16):
    """Brick wall in frame m (local +X along the wall, -Y outward, width W) with window openings left edges xs, width w, tops wtops. Real reveals: piers + spandrels."""
    r = rng(f'fac{seed}'); B = lambda lo, hi, mt, bv=0: b.box(lo, hi, mt, bv, m); e = [0]+[v for x in xs for v in (x, x+w)]+[W]; tops = sorted(wtops)
    for i, (a, c) in enumerate(zip(e[0::2], e[1::2])):                      # piers, in storey-high lifts so brickwork breaks up
        for zz, zh in zip([z0]+[t-h for t in tops], [t-h for t in tops]+[z1]):
            if zh-zz > .01: B((a, -pier if 0 < i < len(xs) else -pier*1.25, zz), (c, .55, zh), brick, .01)
        B((a+.10, -pier-.05, z1-1.15), (c-.10, -pier, z1-.55), LS, .02)
    for x in xs:
        z = z0
        for t in tops+[z1+h]:
            hi = min(t-h, z1)
            if hi-z > .02:
                B((x, 0, z), (x+w, .55, hi), brick); n = int(w/.75)
                if hi-z > 1.2: B((x+.25, -.035, z+.62), (x+w-.25, 0, hi-.42), BB, .01)                          # recessed-panel brick frame
            z = t
        for t in tops:
            if t > z1+.1 or t-h < z0-.6: continue
            k = kinds(x, t, r) if kinds else int(r.integers(0, 5)); inst.append((m @ T(x+w/2, 0, t-h), k))
    for t in tops: B((0, -pier-.07, t+.52), (W, -pier+.02, t+.66), LS, .015) if t < z1-1 and t > z0 else None


def cornice(b, m, W, z, deep=.55):
    """stepped stone cornice with dentils"""
    B = lambda lo, hi, mt, bv=.02: b.box(lo, hi, mt, bv, m); B((-.2, -.30, z-.95), (W+.2, .3, z-.72), LS); B((-.3, -.42, z-.50), (W+.3, .3, z-.28), LS); B((-.38, -deep, z-.28), (W+.38, .3, z-.10), LS)
    for k in range(int(W/.48)): B((k*.48+.08, -.40, z-.72), (k*.48+.30, -.18, z-.50), LS, .01)


# ------------------------------------------------------------------ front building
def tower(c, b, inst, r):
    W, D = X1-X0, Y1-Y0; tops = [WTOP-PITCH*k for k in range(5)]; xs = [1.395+3.83*k for k in range(8)]
    def south(x, t, r):
        col, row = round((x-1.395)/3.83), round((WTOP-t)/PITCH); u, v = r.random(), r.random()
        if (col, row) in AC_CELLS: return 24+int(v*3)+(3 if col < 3 else 0)                  # white window units where the plate has them
        if u < (.62 if col < 3 else .10): return 19+int(v*5)
        return int(v*5)
    b.box((X0+.5, Y0+.36, 0), (X1-.4, Y1-.4, ZT-1.3), 'interior_dark'); ms = T(X0, Y0, 0); facade(b, inst, ms, W, 39.0, ZT-.35, xs, SW, 3.30, tops, 1, kinds=south); cornice(b, ms, W, ZT-.25)
    mw = T(X0, Y1, 0) @ R(-90); wx = [1.2+3.83*k for k in range(5)]; west = lambda x, t, r: 7+int(r.integers(0, 2)) if r.random() < .28 else int(r.integers(0, 5))
    facade(b, inst, mw, D, 39.0, ZT-.35, wx, 2.6, 3.30, tops, 2, kinds=lambda x, t, r: west(x, t, r)+10); cornice(b, mw, D, ZT-.25, .75)
    b.box((X1-.4, Y0, 0), (X1, Y1, ZT-.35), BR); b.box((X0, Y1-.4, 0), (X1, Y1, ZT-.35), BR)                                     # party walls
    for k in range(5): b.box((X1-.02, Y0+2+k*3.8, 30), (X1+.04, Y0+3.4+k*3.8, 62), BB)
    for xq, n in ((X0-.17, 46), (X1-1.0, 46)):                                                                              # quoins on the street corner
        for k in range(n): z = 41.6+k*.52; L = .95 if k % 2 else .6; b.box((xq, Y0-.23, z), (xq+L, Y0+.1, z+.46), LS if k % 2 else BR, .015) if z < ZT-1.6 else None
    for k in range(46): z = 41.6+k*.52; L = .6 if k % 2 else .95; b.box((X0-.22, Y0-.22, z), (X0+.1, Y0-.22+L, z+.46), LS if k % 2 else BR, .015) if z < ZT-1.6 else None
    # parapet, coping with bright edge, inner buttresses (the ladder pattern in the reference)
    zr = ZT-1.25; P = [(X0+.15, Y0+.15), (X1-.15, Y0+.15), (X1-.15, Y1-.15), (X0+.15, Y1-.15), (X0+.15, Y0+.15)]; parapet(b, P, zr-.1, ZT-.06, .42, BR, 'trim_cream', .10, .07, 1.25, r)
    for y in np.arange(Y0+1.3, Y1-.6, 1.32):
        for x, s in ((X0+.36, 1), (X1-.36, -1)): b.prism([(0, 0)]*0 or [(x, y), (x+s*1.15, y), (x+s*1.15, y+.36), (x, y+.36)], zr, zr+.42, LS, rnd=r.random()); b.box((x, y, zr+.4), (x+s*.45, y+.36, ZT-.1), BR, .02)
    for x in np.arange(X0+2, X1-1.5, 1.9): b.box((x, Y1-.75, zr), (x+.36, Y1-.3, ZT-.15), BR, .02)
    b.box((X0+.3, Y0+.3, zr-.8), (X1-.3, Y1-.3, zr-.07), 'roof_membrane_grey', skip='z'); roof_sheets(b, X0+.4, X1-.4, Y0+.4, Y1-.4, zr, 'roof_silver', 1.15, r)
    # fire-escape style ladder + drains on west face
    for y in (Y0+4.6, Y1-1.2): b.cyl((X0-.30, y, 41), (X0-.30, y, ZT-1), .07, GLV, 10)
    return zr


def roof_plant(c, zr, r):
    z = zr+.01; t = lambda x, y, a=0, zz=z: T(x, y, zz) @ R(a); b = MB('triple_plant')
    b.box((21.2, 22.6, zr), (36.6, 27.2, zr+2.1), 'paint_cream', .03); b.box((21.0, 22.4, zr+2.1), (36.8, 27.4, zr+2.28), 'metal_white', .03); roof_sheets(b, 21.3, 36.5, 22.7, 27.1, zr+2.31, 'roof_silver', 1.2, r)
    for k in range(4): b.box((21.9+k*.62, 22.9, zr+2.3), (22.3+k*.62, 24.5, zr+2.85), 'metal_dark', .02)
    for k in range(5): x = 24.8+k*2.2; b.box((x, 22.55, zr+.5), (x+1.2, 22.6, zr+1.7), 'metal_louvre_dark')
    b.box((35.6, 10.6, zr), (43.6, 21.4, zr+2.9), 'metal_grey', .04); b.box((35.4, 10.4, zr+2.9), (43.8, 21.6, zr+3.06), 'metal_white', .03); roof_sheets(b, 35.6, 43.6, 10.6, 21.4, zr+3.09, 'roof_silver', 1.3, r)          # mechanical house: dark ribbed front, white lid
    for k in range(26): b.box((35.7+k*.302, 10.54, zr+.1), (35.82+k*.302, 10.6, zr+2.85), 'metal_dark')
    for k in range(34): b.box((35.54, 10.8+k*.31, zr+.1), (35.6, 10.92+k*.31, zr+2.85), 'metal_dark')
    b.box((38.6, 10.50, zr), (39.6, 10.56, zr+2.1), 'metal_green', .01); b.obj('triple_plant', c)
    K.put('chiller_bank', c, t(30.6, 16.6), 61, w=7.2, d=6.4, h=2.5, n=(3, 2)); K.put('tank_steel', c, t(39.6, 24.9), 62, r=1.75, h=3.7, leg=3.0, courses=5); K.put('skylight_pyramid', c, t(41.6, 18.6, 45, zr+3.1), 63, w=1.6); K.put('sat_dish', c, t(42.6, 12.2, 20, zr+3.1), 64)
    K.put('rtu', c, t(18.9, 12.6), 65, w=1.9, d=3.6); K.put('split_unit', c, t(22.2, 10.6, 8), 66); K.put('split_unit', c, t(23.8, 10.5, -4), 67); K.put('condenser', c, t(21.8, 13.0), 68); K.put('condenser', c, t(23.2, 13.2, 9), 69); K.put('condenser', c, t(21.7, 15.2), 68)
    for k in range(4): K.duct_run(c, [(17.2, 18.0+k*1.5, zr+.1), (17.2, 18.0+k*1.5, zr+1.7), (19.6, 18.0+k*1.5, zr+1.7), (19.6, 18.0+k*1.5, zr+.1)], .7, .7, 70+k)
    K.put('vent_mushroom', c, t(25.4, 19.8), 75); K.put('vent_mushroom', c, t(25.6, 12.2), 75, r=.28); K.put('vent_goose', c, t(34.6, 11.4, 120), 76); K.put('hatch', c, t(45.0, 12.6), 77); K.put('stack', c, t(33.9, 21.6), 78, n=2, h=3.4); K.put('whips', c, t(36.2, 26.4, 0, zr+2.3), 79); K.put('tv_aerial', c, t(16.6, 27.0), 80); K.put('elec_box', c, t(26.6, 22.2), 81)
    for k, (x, y) in enumerate(((20.2, 21.0), (27.5, 10.6), (33.0, 10.2), (45.2, 22.0), (44.9, 26.2), (24.4, 17.6))): K.put('vent_pipe', c, t(x, y), 82+k % 3, h=.7+.2*(k % 3))
    K.pipe_run(c, [(26.6, 21.8, zr+.3), (26.6, 17.5, zr+.3), (27.0, 17.5, zr+.3)], .09, 3, 85, floor=z); K.pipe_run(c, [(34.2, 14, zr+.3), (35.3, 14, zr+.3)], .10, 2, 86); K.pipe_run(c, [(39.6, 23.0, zr+.3), (39.6, 22.0, zr+.3), (44.4, 22.0, zr+.3), (44.4, 10.4, zr+.3)], .07, 2, 87, floor=z)
    K.cable_run(c, [(20.0, 10.6, z+.01), (24.5, 11.6, z+.01), (26.5, 13.4, z+.01)], n=4, seed=88); K.debris(c, [(16, 9.6), (45.6, 9.6), (45.6, 27.6), (16, 27.6)], z+.004, .6, 89, avoid=[(21, 22.4, 36.8, 27.4), (35.4, 10.4, 43.8, 21.6), (27, 13.4, 34.2, 19.8)])


# ------------------------------------------------------------------ ad box and the signs below it
def ads(c, b, r):
    xe = X1-.1; mid = (AX+40.6)/2
    b.box((AX+.12, AY+.10, AZ0), (xe, Y0-.02, AZ1-.12), 'metal_grey', 0); b.box((AX+.12, Y0-.1, AZ0), (X0+.1, Y1-1.0, AZ1-.12), 'metal_grey')
    def sheet(m, w, h, face, n=5, nz=6):                                     # vinyl in frames: panels with a faint belly between the battens
        for i in range(n):
            for j in range(nz):
                u0, u1, v0, v1 = i/n, (i+1)/n, j/nz, (j+1)/nz; q = np.linspace(0, 1, 5); U, V = np.meshgrid(q, q); k = (np.arange(4)[:, None]*5+np.arange(4)).ravel(); F = np.stack([k, k+1, k+6, k+5], 1); a = r.uniform(.0, .022)
                P = np.c_[(u0+(u1-u0)*U.ravel())*w, (v0+(v1-v0)*V.ravel())*h, .02+a*16*(U*(1-U)*V*(1-V)).ravel()]; b.add(P @ m[:3, :3].T+m[:3, 3], F, face, np.c_[u0+(u1-u0)*U.ravel(), v0+(v1-v0)*V.ravel()][F], None, True)
    for x0, x1, f in ((AX, mid, 'print_triple_ad'), (mid, 40.6, 'print_double_ad')): sheet(T(x0, AY+.08, AZ0) @ WALL_S, x1-x0, AZ1-AZ0, f)
    b.box((40.6, AY+.04, AZ0), (xe, AY+.1, AZ1-.1), 'trim_cream'); sheet(T(AX+.08, Y1-1.0, AZ0) @ WALL_W, Y1-1.0-AY, AZ1-AZ0, 'print_wrap_ad', 7, 6)
    for lo, hi in (((AX-.03, AY-.02, AZ1-.14), (xe, AY+.16, AZ1+.02)), ((AX-.03, AY-.02, AZ0-.12), (xe, AY+.16, AZ0+.02)), ((AX-.03, AY-.02, AZ1-.14), (AX+.16, Y1-1, AZ1+.02)), ((AX-.03, AY-.02, AZ0-.12), (AX+.16, Y1-1, AZ0+.02)), ((AX-.05, AY-.05, AZ0), (AX+.10, AY+.10, AZ1)), ((mid-.05, AY-.01, AZ0), (mid+.05, AY+.1, AZ1)), ((AX-.03, Y1-1.1, AZ0), (AX+.2, Y1-.95, AZ1))): b.box(lo, hi, WHT, .02)
    # lid: folded sheet-metal between the ad and the wall, hatch ribs, cable
    b.box((AX+.1, AY+.1, AZ1-.13), (xe, Y0+.02, AZ1-.06), 'metal_galv_dirty'); b.box((AX+.1, Y0, AZ1-.13), (X0+.02, Y1-1.0, AZ1-.06), 'metal_galv_dirty')
    for x in np.arange(AX+1.2, xe, 2.4): b.box((x, AY+.1, AZ1-.06), (x+.05, Y0, AZ1-.01), GLV)
    for y in np.arange(Y0+1, Y1-1, 2.4): b.box((AX+.1, y, AZ1-.06), (X0, y+.05, AZ1-.01), GLV)
    for x in np.arange(AX+1.5, 40, 3.3): b.tube([(x, AY+.2, AZ1), (x, AY+.2, AZ1+.45), (x, AY-1.1, AZ1+.45), (x, AY-1.2, AZ1+.25)], .03, DRK, 7); b.box((x-.28, AY-1.36, AZ1+.10), (x+.28, AY-1.08, AZ1+.27), 'metal_black', .03)
    for y in np.arange(AY+2, Y1-2, 3.6): b.tube([(AX+.2, y, AZ1), (AX+.2, y, AZ1+.45), (AX-1.1, y, AZ1+.45), (AX-1.2, y, AZ1+.25)], .03, DRK, 7); b.box((AX-1.36, y-.28, AZ1+.10), (AX-1.08, y+.28, AZ1+.27), 'metal_black', .03)
    catwalk(b, [(AX, AY), (40.5, AY)], [(AX, AY-.75), (40.5, AY-.75)], AZ0-.25, 1.5, .35, 0, GLV)
    # base building: stone piers, VR + red boxes, FINANCE canopy, shopfronts
    y = AY+.35; b.box((X0-.3, y, 8.4), (X1, Y0+.6, AZ0-.1), BB, .02); b.box((X0-.3, y, 3.4), (X1, Y0+.6, 8.4), BR, .02); b.box((X0-.45, y-.12, 13.55), (X1, y+.05, 13.9), LS, .03)
    panel(b, T(13.75, y, 8.95) @ WALL_S, 5.9, 4.1, 'box_vr', .42, .10, DRK); panel(b, T(13.65, y, 5.2) @ WALL_S, 5.7, 3.5, 'box_red_sign', .42, .10, DRK)
    for k in range(4):                                                          # plain mezzanine windows east of the signs
        x = 21.6+k*6.2; b.box((x, y-.05, 5.0), (x+4.6, y+.02, 8.0), DRK); [b.quad((x+.08+q*1.13, y-.06, 5.08), (x+1.12+q*1.13, y-.06, 5.08), (x+1.12+q*1.13, y-.06, 7.92), (x+.08+q*1.13, y-.06, 7.92), 'glass_window', rnd=.2+.17*k) for q in range(4)]; b.box((x-.1, y-.15, 4.82), (x+4.7, y, 5.0), LS, .02)
    cy = 5.6; b.box((13.2, cy, 2.5), (21.3, y, 4.85), 'metal_black', .03); b.box((13.1, cy-.05, 4.85), (21.4, y, 4.93), 'metal_alu', .02); panel(b, T(13.2, cy, 2.48) @ WALL_S, 8.1, 2.40, 'box_finance_blue', .16, .07, DRK); roof_sheets(b, 13.3, 21.2, cy+.1, y-.05, 4.96, 'roof_membrane_grey', 1.2, r)
    b.box((13.16, cy-.02, 2.40), (21.34, y, 2.5), 'metal_alu', .02); [b.cyl((14.1+k*.92, cy+.9, 2.40), (14.1+k*.92, cy+.9, 2.36), .09, 'shop_cool', 12) for k in range(8)]
    storefront(b, X0-.2, 21.2, y+.1, .05, 2.4, 5, 4, 31, door=1, light='shop_cool'); xs = np.linspace(21.5, X1, 6)
    for k in range(5): storefront(b, xs[k]+.25, xs[k+1]-.1, y+.1, .05, 3.4, 4, 3, 40+k, door=k % 3); b.box((xs[k]-.25, y-.05, 0), (xs[k]+.25, Y0+.6, 3.45), LS, .02); j = (k+2) % 8; panel(b, T(xs[k]+.3, y, 3.5) @ WALL_S, xs[1]-xs[0]-.6, .85, 'print_shops', .22, .04, DRK, uv=((0, 1-(j+1)/8), (1, 1-j/8)))
    b.box((X0-.3, y, 0), (X0-.2, Y0+.6, 3.45), LS)
    # west base: shopfronts and projecting signs along the avenue
    xw = X0-.35; b.box((xw, y, 4.3), (X0+.6, Y1, AZ0-.1), LS, .02); n = 4; w = (Y1-y-.3)/n
    for k in range(n):
        a = y+.2+k*w; b.box((xw-.06, a-.3, 0), (X0+.4, a+.3, 4.3), LS, .02); storefront(b, 0, w-.6, .1, .05, 4.1, 3.2, 3, 60+k, door=k % 3, m=T(xw, a+w-.3, 0) @ R(-90), light='shop_warm' if k % 2 else 'shop_cool'); j = (k*3+2) % 8
        panel(b, T(xw, a+w-.35, 4.4) @ WALL_W, w-.7, .85, 'print_shops', .20, .03, DRK, uv=((0, 1-(j+1)/8), (1, 1-j/8))); [b.quad((xw-.02, a+.7+q*1.8+1.3, 6.4+f*3.6), (xw-.02, a+.7+q*1.8, 6.4+f*3.6), (xw-.02, a+.7+q*1.8, 8.9+f*3.6), (xw-.02, a+.7+q*1.8+1.3, 8.9+f*3.6), 'glass_window') for q in range(2) for f in range(2)]
    for yy, z0, h, f, uv in ((11.2, 6.0, 5.2, 'box_red_sign', ((0, .5), (.45, 1))), (19.5, 5.8, 6.0, 'box_vr', ((.2, .2), (.8, .75)))): b.box((xw-1.35, yy-.15, z0), (xw-.15, yy+.15, z0+h), DRK, .02); b.quad((xw-1.3, yy-.16, z0+.06), (xw-.2, yy-.16, z0+.06), (xw-.2, yy-.16, z0+h-.06), (xw-1.3, yy-.16, z0+h-.06), f, np.array([[[uv[0][0], uv[0][1]], [uv[1][0], uv[0][1]], [uv[1][0], uv[1][1]], [uv[0][0], uv[1][1]]]], float)); [b.beam((xw, yy, q), (xw-.2, yy, q), .06, .06, DRK) for q in (z0+.5, z0+h-.5)]


# ------------------------------------------------------------------ neighbour behind
def neighbour(c, inst, r):
    b = MB('triple2'); x0, x1, y0, y1, zt = 13.2, 46.9, 31.8, 60.0, 67.2; zr = zt-1.3; W, D = x1-x0, y1-y0; h = 2.9; tops = [zt-2.3-5.0*k for k in range(12)]
    b.box((x0+.5, y0+.4, 0), (x1-.4, y1-.4, zr-.1), 'interior_dark'); ms = T(x0, y0, 0); facade(b, inst, ms, W, 40.0, zt-.35, [1.5+3.95*k for k in range(8)], 2.6, 3.30, [zt-2.4-5.22*k for k in range(5)], 3, BR, kinds=lambda x, t, r: 10+int(r.integers(0, 5))); cornice(b, ms, W, zt-.25)
    b.box((x0, y0, 0), (x1, y0+.4, 40), BR); b.box((x1-.4, y0, 0), (x1, y1, zt-.35), BR); b.box((x0, y1-.4, 0), (x1, y1, zt-.35), BR)
    mw = T(x0, y1, 0) @ R(-90); xs = [1.1+3.42*k for k in range(8)]; facade(b, inst, mw, D, 5.2, zt-.35, xs, 2.6, 3.30, [t for t in tops if t > 9], 4, LS, kinds=lambda x, t, r: 10+(7+int(r.integers(0, 2)) if r.random() < .22 else int(r.integers(0, 5))), pier=.30); cornice(b, mw, D, zt-.25, .95); cornice(b, mw, D, 11.0, .7)
    n = 5; w = D/n
    for k in range(n): a = k*w; b.box((a-.0, -.32, 0), (a+.7, .5, 5.2), LS, .02, mw); storefront(b, a+.7, a+w, .05, .05, 4.2, 3.2, 3, 80+k, door=k % 3, m=mw, light='shop_warm' if k % 2 else 'shop_cool'); j = (k*5+1) % 8; panel(b, mw @ T(a+.8, 0, 4.3) @ WALL_S, w-.2, .85, 'print_shops', .22, .03, DRK, uv=((0, 1-(j+1)/8), (1, 1-j/8)))
    P = [(x0+.15, y0+.15), (x1-.15, y0+.15), (x1-.15, y1-.15), (x0+.15, y1-.15), (x0+.15, y0+.15)]; parapet(b, P, zr-.1, zt-.06, .45, BR, 'trim_cream', .10, .08, 1.3, r); b.box((x0+.3, y0+.3, zr-.8), (x1-.3, y1-.3, zr-.05), 'gravel_pale', skip='z')
    roof_sheets(b, 18.5, 28.6, y0+.5, y1-.5, zr+.02, 'roof_tar', 1.1, r); roof_sheets(b, 43.2, x1-.4, y0+.5, y1-.5, zr+.02, 'roof_membrane_grey', 1.1, r)
    for x in (19.6, 23.2): b.box((x, 36.6, zr), (x+2.4, 42.4, zr+2.4), 'metal_white', .05); b.box((x+.2, 36.55, zr+.3), (x+2.2, 36.6, zr+2.1), 'metal_louvre_dark'); b.box((x-.05, 36.5, zr+2.4), (x+2.45, 42.5, zr+2.5), 'metal_galv', .02)
    b.box((32.6, 34.6, zr-.5), (42.2, 41.2, zr+.06), 'interior_dark'); [b.box(lo, hi, BR, .02) for lo, hi in (((32.3, 34.3, zr-.1), (42.5, 34.65, zr+.9)), ((32.3, 41.2, zr-.1), (42.5, 41.5, zr+.9)), ((32.3, 34.6, zr-.1), (32.65, 41.2, zr+.9)), ((42.2, 34.6, zr-.1), (42.5, 41.2, zr+.9)))]
    for k in range(8): x = 33.6+k*1.1; b.ibeam((x, 34.5, zr+.95), (x, 41.4, zr+.95), .14, .2, 'metal_rust')
    b.ibeam((32.4, 38, zr+1.1), (42.4, 38, zr+1.1), .2, .28, 'metal_rust'); b.obj('triple2', c); t = lambda x, y, a=0: T(x, y, zr+.02) @ R(a)
    K.put('bulkhead', c, t(30.4, 44.6), 90); K.put('cooling_tower', c, t(36.6, 48.6), 91, w=7.0, d=5.0, h=2.6, nx=2, ny=1); K.put('tank_wood', c, t(23.4, 50.2), 92); K.put('vent_mushroom', c, t(16.6, 35.4), 93); K.put('hatch', c, t(16.4, 39.2), 94); K.put('vent_goose', c, t(29.8, 34.2, 40), 95); K.put('condenser', c, t(44.8, 35.0), 96); K.put('condenser', c, t(44.8, 36.6), 97)
    K.debris(c, [(14.6, 33), (31.5, 33), (31.5, 58), (14.6, 58)], zr+.03, .5, 98, avoid=[(19, 36, 26.2, 43), (20.5, 47.5, 26.5, 53)]); K.pipe_run(c, [(17.6, 34.6, zr+.35), (17.6, 45, zr+.35), (28.6, 45, zr+.35)], .08, 2, 99, floor=zr+.02)
    # tall blue blade sign near the north corner, on outrigger steel
    s = MB('blade'); X0_, X1_, y, z0, z1 = 9.85, 12.0, 57.6, 6.8, 35.2; s.box((X0_, y-.22, z0), (X1_, y+.22, z1), 'paint_blue', .04)
    for q, m in ((-1, None), (1, None)):
        V = [(X0_+.06, y-.235, z0+.08), (X1_-.06, y-.235, z0+.08), (X1_-.06, y-.235, z1-.08), (X0_+.06, y-.235, z1-.08)] if q < 0 else [(X1_-.06, y+.235, z0+.08), (X0_+.06, y+.235, z0+.08), (X0_+.06, y+.235, z1-.08), (X1_-.06, y+.235, z1-.08)]; s.quad(*V, 'box_blade', 'unit')
    for x in (X0_, X1_): s.box((x-.07, y-.27, z0-.05), (x+.07, y+.27, z1+.05), WHT, .02)
    for z in np.arange(z0+1.2, z1, 3.4): s.ibeam((X1_, y, z), (x0+.1, y, z), .14, .2, DRK, .02); s.beam((X1_-.3, y, z), (x0, y+1.8, z+.9), .05, .05, DRK)
    s.obj('blade_sign', c)


def build():
    c = collection('triple'); r = rng('triple'); b = MB('triple'); inst = []; zr = tower(c, b, inst, r); ads(c, b, r); b.obj('triple_body', c); roof_plant(c, zr, r); neighbour(c, inst, r)
    S = [window(k, SW, 3.30) for k in range(5)]+[window(20+k, SW, 3.30, True) for k in range(2)]+[window(30+k, SW, 3.30, ac=True) for k in range(2)]; S += [S[0]]; S += [window(40+k, 2.6, 3.30) for k in range(5)]+[window(50+k, 2.6, 3.30, True) for k in range(2)]+[window(60+k, 2.6, 3.30, ac=True) for k in range(2)]
    S += [window(70+k, SW, 3.30, True, drawn=d) for k, d in enumerate(((1, 1, 1), (.62, .62, .62), (1, .35, 1), (.8, .8, .3), (.45, 1, 1)))]      # 19..23 shades
    S += [window(80+k, SW, 3.30, ac=True, big=1.5) for k in range(3)]+[window(90+k, SW, 3.30, True, ac=True, drawn=d, big=1.5) for k, d in enumerate(((1, 1, .6), (.7, .7, .7), (.5, 1, 1)))]      # 24..29 AC
    instances('triple_windows', S, [m for m, _ in inst], c, [k for _, k in inst])
