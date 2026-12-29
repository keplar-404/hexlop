"""MID: the 2-3 storey retail block under the LED towers (x -57..-18, y 3.5..66, roof ~8.3, parapets ~9).
Public: build(). West third = white bays with ribbed skylight monitors; centre = tan stucco with the blue SUPERDRIP fascia; east = NOCTURNE theatre entrance."""
from assets import kit_roof as K
from assets.signs import letters, panel, storefront, WALL_S, WALL_E, WALL_W, polyline
from lib.core import *

XW, XT, XE, XR = -57.0, -48.5, -25.4, -18.0      # west edge | tan begins | entrance begins | avenue edge
YF, YB, ZR, ZP = 3.6, 66.0, 8.25, 9.0
TAN, CRM, WH = 'paint_ochre', 'trim_cream', 'paint_cream'


def wallbox(b, lo, hi, m, bv=.02): return b.box(lo, hi, m, bv)


def parapet(b, pts, z0, z1, w, wall, cap, capz=.09, over=.05, step=1.5, r=None):
    """poly-line parapet with separate coping stones (each a hair out of line) and a flashing strip at its foot"""
    r = r or rng('par')
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        L = math.hypot(x1-x0, y1-y0); a = math.degrees(math.atan2(y1-y0, x1-x0)); m = T(x0, y0, 0) @ R(a); b.box((-w/2, -w/2, z0), (L+w/2, w/2, z1), wall, 0, m); b.box((0, -w/2-.02, z0), (L, w/2+.02, z0+.22), 'metal_galv_dirty', 0, m)
        n = max(1, int(L/step))
        for k in range(n): j = r.normal(0, .004); b.box((-w/2-over+k*(L+w+2*over)/n+.005, -w/2-over+j, z1), (-w/2-over+(k+1)*(L+w+2*over)/n-.005, w/2+over+j, z1+capz+r.normal(0, .004)), cap, .012, m)
    return b


def roof_sheets(b, x0, x1, y0, y1, z, m, sw=1.0, r=None, along='y'):
    """rolled roofing: overlapping sheets a few mm proud of each other, with end laps"""
    r = r or rng('sheet'); n = max(1, round((x1-x0)/sw)) if along == 'y' else max(1, round((y1-y0)/sw))
    for k in range(n):
        L0, L1 = (y0, y1) if along == 'y' else (x0, x1); a = L0
        while a < L1-.05:
            e = min(L1, a+r.uniform(5, 9)); e = L1 if L1-e < 1.5 else e; zz = z+.006*(k % 2)+r.uniform(0, .004)
            if along == 'y': b.box((x0+k*(x1-x0)/n-.04, a-.06, z-.06), (x0+(k+1)*(x1-x0)/n+.04, e+.02, zz), m, 0, skip='z')
            else: b.box((a-.06, y0+k*(y1-y0)/n-.04, z-.06), (e+.02, y0+(k+1)*(y1-y0)/n+.04, zz), m, 0, skip='z')
            a = e
    return b


def skylight(b, x0, x1, y0, y1, z, r):
    """saw-tooth monitor: white steel kerb, ribbed sloped glass toward the street, sheet-metal back and cheeks"""
    H, h0 = 1.75, .38; yb = y1; k0 = z
    b.box((x0-.10, y0-.10, k0-.05), (x1+.10, yb+.12, k0+h0), 'metal_white', .02); P = [(y0, k0+h0), (yb-.55, k0+H), (yb, k0+H), (yb, k0+h0)]
    for x, s in ((x0, -1), (x1, 1)):                       # cheeks
        V = np.array([(x, *p) for p in P]); b.add(V, [0, 1, 2, 3] if s > 0 else [3, 2, 1, 0], 'metal_white')
    b.box((x0-.03, yb-.60, k0+H-.04), (x1+.03, yb+.06, k0+H+.05), 'metal_white', .02); b.box((x0, yb-.02, k0+h0), (x1, yb+.02, k0+H), 'metal_galv')
    n = int((x1-x0)/.42); w = (x1-x0)/n; d = np.array([0, yb-.55-y0, H-h0]); L = np.linalg.norm(d); u = d/L; nm = np.array([0, -u[2], u[1]])
    for k in range(n):
        a = np.array([x0+k*w+.03, y0, k0+h0])+nm*(.01+r.uniform(0, .006)); a2 = a+np.array([w-.06, 0, 0])
        for q in range(3): p, e = d*(q/3+.004), d*((q+1)/3-.004); b.quad(a+p, a2+p, a2+e, a+e, 'frosted_rib')
    for k in range(n+1): p = np.array([x0+k*w, y0, k0+h0]); b.beam(p+nm*.03, p+d+nm*.03, .05, .09, 'metal_white', up=nm)
    for t in (0, 1/3, 2/3, 1): p = np.array([x0, y0, k0+h0])+d*t+nm*.045; b.beam(p, p+[x1-x0, 0, 0], .05, .05, 'metal_white')
    b.box((x0-.12, y0-.22, k0-.02), (x1+.12, y0-.10, k0+.10), 'metal_galv_dirty', .01)


def bay_roof(b, x0, x1, y0, y1, z, zt, r):
    """raised white-rimmed roof bay filled with pale gravel"""
    b.box((x0, y0, ZR-.3), (x1, y1, z-.10), WH, .02); b.box((x0+.30, y0+.30, z-.14), (x1-.30, y1-.30, z), 'gravel_pale', skip='z')
    for k in range(3): X, Y = r.uniform(x0+1.2, x1-1.2), r.uniform(y0+1, y1-1); b.cyl((X, Y, z), (X, Y, z+.5), .07, 'metal_galv', 10); b.cyl((X, Y, z+.5), (X, Y, z+.62), .15, 'metal_galv', 12, .02); b.box((X-.35, Y-.35, z), (X+.35, Y+.35, z+.02), 'roof_tar')
    for k in range(5): b.box((x0+.9+k*.62, y0+.9, z), (x0+.9+k*.62+.58, y0+1.5, z+.05), 'concrete_dirty', .01)
    for lo, hi in (((x0, y0), (x1, y0+.34)), ((x0, y1-.34), (x1, y1)), ((x0, y0+.34), (x0+.34, y1-.34)), ((x1-.34, y0+.34), (x1, y1-.34))): b.box((*lo, z-.05), (*hi, zt-.06), WH, .015); b.box((lo[0]-.04, lo[1]-.04, zt-.06), (hi[0]+.04, hi[1]+.04, zt), 'metal_white', .015)


def front(b, c, r):
    # -- white part: deep fascia, big display window
    b.box((XW, YF+1.5, 0), (XT, YF+2.0, .0+.5), WH, .02); y = YF+1.6
    b.box((XW, y, 6.6), (XT, y+.6, ZP), WH, .03); b.box((XW, y, 0), (XW+1.7, y+.6, 6.6), WH, .02); b.box((XT-.7, y, 0), (XT, y+.6, 6.6), WH, .02)
    for z in (7.3, 8.2): b.box((XW-.04, y-.05, z), (XT, y, z+.07), 'metal_white', .01)
    storefront(b, XW+1.7, XT-.7, y+.1, .15, 6.5, 5.2, 4, 1, door=3, light='shop_warm'); b.box((XW-.08, y-.1, ZP), (XT+.05, y+.7, ZP+.10), 'metal_white', .02)
    b.box((XW+1.5, y-1.25, 6.42), (XT-.5, y+.05, 6.58), 'metal_white', .02)
    for k in range(5): x = XW+1.7+k*1.5; b.beam((x, y, 7.4), (x, y-1.2, 6.58), .025, .025, 'metal_dark')
    # -- tan part: piers, openings, letters on a blue vinyl fascia
    y = YF; edges = [XT, -46.4, -44.4, -42.9, -41.0, -39.5, -36.2, -34.6, -31.2, -29.8, -26.6, XE]                                  # pier/opening alternation
    z0 = 4.15; b.box((XT, y, z0), (XE, y+.55, ZP-.25), TAN, .02); b.box((XT-.08, y-.10, ZP-.28), (XE+.06, y+.62, ZP-.12), CRM, .03); b.box((XT-.04, y-.05, ZP-.50), (XE+.03, y, ZP-.38), CRM, .015)
    n = 16
    for k in range(n): a = XT-.1+k*(XE-XT+.18)/n; b.box((a+.006, y-.13, ZP-.12), (a+(XE-XT+.18)/n-.006, y+.66, ZP+.02+r.normal(0, .004)), CRM, .02)
    for a, e in zip(edges[0::2], edges[1::2]): b.box((a, y-.04, 0), (e, y+.55, z0), TAN, .02); b.box((a-.05, y-.10, 0), (e+.05, y+.1, .55), 'limestone', .02); b.box((a-.04, y-.08, z0-.28), (e+.04, y+.02, z0-.1), CRM, .015)
    for i, (a, e) in enumerate(zip(edges[1::2], edges[2::2])):
        w = e-a; storefront(b, a, e, y+.18, .05, z0-.1, 4.2, max(1, round(w/1.1)), 10+i, door=0 if i in (0, 4) else None, light='shop_warm' if i != 2 else 'shop_cool', sill=.3)
        if i == 0: b.box((a+.1, y+.12, .06), (e-.1, y+.14, 3.2), 'metal_grey'); [b.box((a+.1, y+.08, .1+q*.155), (e-.1, y+.12, .23+q*.155), 'metal_galv_dirty', .01) for q in range(20)]      # closed roller shutter
    f0, f1, fz0, fz1 = -42.05, -25.75, 4.28, 7.45
    panel(b, T(f0, y-.02, fz0) @ WALL_S, f1-f0, fz1-fz0, 'print_superdrip_fascia', .26, .06, 'metal_alu'); letters(b, 'superdrip', T(f0+3.0, y-.27, fz0+1.20) @ WALL_S, 10.5, .16, 1.18)
    for k in range(7): x = f0+1.2+k*2.3; b.tube([(x, y-.1, fz1+.22), (x, y-1.0, fz1+.42), (x, y-1.12, fz1+.22)], .022, 'metal_dark', 7); b.cyl((x, y-1.12, fz1+.26), (x, y-1.06, fz1+.04), .05, 'metal_dark', 12, .13)
    for x in (-47.6, -45.4): panel(b, T(x-.45, y-.06, 4.7) @ WALL_S, .9, 1.3, 'led_kiosk' if x > -46 else 'print_shops', .12, .05, 'metal_dark', uv=((0, .625), (.4, .75)))
    b.cyl((XT+.25, y-.12, .3), (XT+.25, y-.12, ZP-.3), .07, 'metal_galv', 10); b.box((XT+.10, y-.25, ZP-.75), (XT+.42, y-.02, ZP-.35), 'metal_galv', .02)
    for z in (1.6, 3.6, 5.8): b.box((XT+.14, y-.2, z), (XT+.36, y-.02, z+.05), 'metal_galv')
    # side return of the tan block beside the theatre forecourt: navy wall with poster frames
    b.box((XE-.5, y, 0), (XE, 11.9, ZP-.12), TAN, .02); b.box((XE, y+.6, .3), (XE+.05, 11.8, 7.2), 'navy_panel')
    for k in range(3): panel(b, T(XE+.05, y+1.2+k*2.4, 1.1) @ WALL_E, 1.7, 2.5, 'box_red_sign' if k == 1 else 'box_vr', .12, .06, 'metal_alu', uv=((.05+.3*k, 0), (.35+.3*k, 1)))


def theatre(b, c, r):
    """NOCTURNE: recessed dark entrance, marquee box, lit ticket lobby"""
    y, zt = 11.8, 8.45; x0, x1 = XE, XR
    b.box((x0, y, 4.4), (x1, y+.6, zt), 'navy_panel', .03); b.box((x0, y, 0), (x0+.9, y+.7, 4.4), 'navy_panel', .02); b.box((x1-.6, y, 0), (x1, y+.7, 4.4), 'navy_panel', .02)
    b.box((x0-.02, y-.12, zt-.02), (x1+.1, y+.7, zt+.14), 'metal_galv', .02)
    for k in range(1, 5): x = x0+k*(x1-x0)/5; b.box((x-.01, y-.012, 4.5), (x+.01, y, zt-.1), 'metal_black')
    panel(b, T(x0+.25, y-.02, 6.75) @ WALL_S, 6.7, 1.45, 'box_marquee', .45, .05, 'metal_alu')
    # projecting marquee canopy with bulb soffit, pale upper lip like the reference
    b.box((x0+.5, y-1.7, 4.15), (x1-.2, y, 4.75), 'metal_black', .03); b.box((x0+.45, y-1.75, 4.75), (x1-.15, y, 4.84), 'metal_alu', .02); b.box((x0+.75, y-1.45, 4.84), (x1-.45, y-.1, 4.86), 'roof_membrane_grey')
    b.box((x0+.6, y-1.73, 4.2), (x1-.3, y-1.70, 4.7), 'led_ticker2')
    for k in range(12):
        for q in range(3): b.cyl((x0+.95+k*.5, y-1.35+q*.5, 4.15), (x0+.95+k*.5, y-1.35+q*.5, 4.11), .035, 'shop_warm', 8)
    storefront(b, x0+.9, x1-.6, y+.25, .05, 4.1, 5.5, 5, 77, door=2, light='shop_warm', sill=.12); b.box((x0+.9, y+3.0, .05), (x1-.6, y+3.1, 2.6), 'interior_dark')
    # forecourt: inlaid strips, brass rail
    for k in range(9): b.box((x0+.1, YF+.4+k*.9, 0), (x1-.05, YF+.4+(k+1)*.9-.012, .18+.004*(k % 2)), 'concrete_dirty', .004)
    for x in (x0+1.6, x0+3.4, x0+5.2): b.tube([(x, y-2.2, .18), (x, y-2.2, 1.1), (x, y-3.6, 1.1), (x, y-3.6, .18)], .025, 'paint_yellow', 8)


def west_side(b, c, r):
    """sun-lit wall on the pedestrian street (x=-57, faces -X): shopfronts, awnings, sign band; mostly glancing but casts and catches light"""
    b.box((XW, YF+2.2, 4.1), (XW+.5, YB, ZP-.1), WH, .02); n = 12; w = (YB-6.5)/n
    for k in range(n):
        a = 6.5+k*w; b.box((XW-.06, a-.3, 0), (XW+.5, a+.3, 4.1), WH, .02); m = T(XW, a+w-.3, 0) @ R(-90)
        if k % 3 != 2: storefront(b, 0, w-.6, .1, .05, 4.0, 3.0, 3, 100+k, door=k % 3, m=m, light='shop_warm' if k % 2 else 'shop_cool')
        else: b.box((XW+.05, a+.3, 0), (XW+.1, a+w-.3, 4.0), 'metal_louvre_dark')
        j = k % 8; panel(b, T(XW-.0, a+w-.35, 4.15) @ WALL_W, w-.7, .78, 'print_shops', .16, .03, 'metal_dark', uv=((0, 1-(j+1)/8), (1, 1-j/8)))
        if k % 2 == 0:
            p0, p1 = a+.4, a+w-.4; z0, z1, o = 4.1, 3.2, 1.35; b.add([(XW-.02, p0, z0), (XW-.02, p1, z0), (XW-o, p1, z1), (XW-o, p0, z1)], [0, 1, 2, 3], ['awning_red', 'awning_stripe', 'awning_green'][k//2 % 3]); b.add([(XW-o, p0, z1), (XW-o, p1, z1), (XW-o, p1, z1-.28), (XW-o, p0, z1-.28)], [0, 1, 2, 3], ['awning_red', 'awning_stripe', 'awning_green'][k//2 % 3])
            for q in (p0, p1): b.beam((XW, q, z1-.1), (XW-o, q, z1), .03, .03, 'metal_dark')


def back_and_east(b, c, r):
    b.box((XW, YB-.5, 0), (XR, YB, ZP-.1), TAN, .02)
    for k in range(9): x = XW+1.5+k*4.2; b.box((x, YB, .2), (x+2.8, YB+.06, 3.1), 'metal_louvre_dark' if k % 3 else 'metal_galv')
    # avenue side under BB1/BB2, y 12..66
    b.box((XR-.5, 12.4, 4.2), (XR, YB, ZR+.25), 'limestone', .02); n = 11; w = (YB-12.6)/n
    for k in range(n):
        a = 12.6+k*w; b.box((XR-.5, a-.28, 0), (XR+.06, a+.28, 4.2), 'limestone', .02); storefront(b, 0, w-.56, .08, .05, 4.1, 3.0, 3, 200+k, door=k % 3, m=T(XR, a+.28, 0) @ R(90), light='shop_warm' if k % 3 else 'shop_cool')
        j = (k*3+1) % 8; panel(b, T(XR, a+.35, 4.3) @ WALL_E, w-.7, .80, 'print_shops', .18, .03, 'metal_dark', uv=((0, 1-(j+1)/8), (1, 1-j/8)))
        if k in (2, 5, 8): b.add([(XR+.02, a+.4, 4.2), (XR+.02, a+w-.4, 4.2), (XR+1.3, a+w-.4, 3.3), (XR+1.3, a+.4, 3.3)], [3, 2, 1, 0], ['awning_green', 'awning_red', 'awning_stripe'][k % 3]); b.add([(XR+1.3, a+.4, 3.3), (XR+1.3, a+w-.4, 3.3), (XR+1.3, a+w-.4, 3.0), (XR+1.3, a+.4, 3.0)], [0, 1, 2, 3][::-1], ['awning_green', 'awning_red', 'awning_stripe'][k % 3])


def roofs(b, c, r):
    # slabs
    b.box((XT, YF+.3, 5.0), (XE-.2, YB-.3, ZR-.07), 'roof_membrane_grey', skip='z'); b.box((XW+.3, YF+2, 5.0), (XT, YB-.3, ZR-.07), 'roof_membrane_grey', skip='z'); b.box((XE-.2, 12.2, 5.0), (XR-.3, YB-.3, ZR-.11), 'roof_tar', skip='z')
    roof_sheets(b, XT+.3, XE-.4, 10.2, 46.6, ZR, 'roof_membrane_grey', 1.05, r); roof_sheets(b, XE-.2, XR-.35, 12.5, YB-.6, ZR-.04, 'roof_tar', 1.0, r)
    b.box((XT+.25, YF+.6, ZR-.06), (XE-.25, 10.3, ZR+.02), 'gravel_pale', skip='z'); b.box((XT+.25, 12, ZR-.06), (XT+3.2, 40, ZR+.018), 'gravel_pale', skip='z')     # ballast along the street front and west strip
    b.box((XW+1.5, 35.6, ZR-.06), (XT-.1, YB-.5, ZR+.02), 'gravel_pale', skip='z'); b.box((XT-.1, 58, ZR-.06), (-47, YB-.5, ZR+.016), 'gravel_pale', skip='z')
    # parapets
    parapet(b, [(XT+.12, YF+.6), (XT+.12, 47)], ZR-.1, ZP, .34, TAN, CRM, r=r); parapet(b, [(XE-.2, 11.9), (XE-.2, YF+.6)], ZR-.1, ZP-.05, .34, TAN, CRM, r=r)
    parapet(b, [(XR-.2, YB-.3), (XR-.2, 12.5)], ZR-.1, ZR+.5, .32, 'limestone', CRM, r=r); parapet(b, [(XR-.3, YB-.2), (XW+.8, YB-.2)], ZR-.1, ZP, .36, TAN, CRM, r=r)
    b.box((XW, 27.0, ZR-.2), (XW+1.45, YB, ZP-.04), WH, .02); n = 16                                                                                   # broad white west parapet
    for k in range(n): a = 27+k*(YB-27)/n; b.box((XW-.06, a+.006, ZP-.04), (XW+1.5, a+(YB-27)/n-.006, ZP+.05+r.normal(0, .005)), 'metal_white', .015); b.box((XW+.35, a+.05, ZP+.05), (XW+1.1, a+(YB-27)/n-.05, ZP+.07), 'metal_galv')
    # white bays with three ribbed monitors
    bay_roof(b, XW+.15, XT-.1, 5.9, 11.6, ZP+.15, ZP+.75, r); bay_roof(b, XW+.4, XT-.1, 27.1, 35.2, ZP+.15, ZP+.75, r)
    b.box((XW+.15, 11.6, ZR-.2), (XT-.1, 27.1, ZR+.55), WH, .02)
    for k, (a, e) in enumerate(((12.2, 16.0), (17.1, 21.0), (22.1, 26.2))): skylight(b, XW+.45, XT-.45, a, e, ZR+.6, r)
    for a in (16.55, 21.55): b.box((XW+.5, a-.25, ZR+.55), (XT-.5, a+.25, ZR+.57), 'metal_galv_dirty')
    # rear stair / lift block: brown front wall, flat tan roof
    bx0, bx1, by0, by1, bz = -49.4, -37.6, 47.2, 57.2, 12.6
    b.box((bx0, by0, ZR-.1), (bx1, by1, bz-.5), 'brick_tan', .02); parapet(b, [(bx0+.18, by0+.18), (bx1-.18, by0+.18), (bx1-.18, by1-.18), (bx0+.18, by1-.18), (bx0+.18, by0+.18)], bz-.5, bz, .36, 'brick_tan', CRM, r=r); roof_sheets(b, bx0+.3, bx1-.3, by0+.3, by1-.3, bz-.42, 'roof_membrane_grey', 1.0, r)
    b.box((bx0-.06, by0-.06, 9.9), (bx1+.06, by0, 10.05), CRM, .015); b.box((-42.5, by0-.05, ZR), (-41.5, by0-.0, ZR+2.1), 'metal_green', .02)
    for x in (-47.6, -45.4): b.box((x, by0-.02, 10.5), (x+1.3, by0+.1, 11.8), 'metal_white', .02); b.quad((x+.08, by0-.03, 10.58), (x+1.22, by0-.03, 10.58), (x+1.22, by0-.03, 11.72), (x+.08, by0-.03, 11.72), 'glass_window')
    roof_sheets(b, -47.2, -38.4, 57.6, YB-.5, ZR+.35, 'roof_silver', 1.1, r); b.box((-47.25, 57.5, ZR-.1), (-38.3, YB-.5, ZR+.3), WH, .02)
    # grey lower apron between the block and the fan deck, pads, walk boards
    roof_sheets(b, -45.5, -33.8, 39.5, 46.8, ZR+.03, 'roof_silver', 1.0, r); roof_sheets(b, -38.6, -26.2, 7.6, 12.8, ZR+.10, 'roof_silver', 1.2, r, 'x')
    for k in range(15): b.box((-47.9+r.normal(0, .02), 13.5+k*1.9, ZR+.02), (-47.1, 13.5+k*1.9+1.7, ZR+.06), 'concrete_dirty', .01, rnd=r.random())


def plant(c, r):
    z = ZR+.02; t = lambda x, y, zz=z, a=0: T(x, y, zz) @ R(a)
    K.put('cooling_tower', c, t(-40.6, 32.6), 21, w=9.2, d=6.6, h=2.6, nx=2, ny=1, intake='y', fan_r=1.45, frame=None, hoops=False)
    # white pipe-crowned deck: three packaged units shoulder to shoulder on a steel platform
    b = MB('midplant'); x0, x1, y0, y1 = -41.2, -31.2, 12.6, 23.8; zd = ZR+1.15
    for x in np.linspace(x0+.3, x1-.3, 4):
        for y in np.linspace(y0+.3, y1-.3, 4): b.box((x-.09, y-.09, ZR), (x+.09, y+.09, zd-.3), 'metal_grey'); b.box((x-.25, y-.25, ZR), (x+.25, y+.25, ZR+.06), 'metal_galv')
        b.ibeam((x, y0, zd-.15), (x, y1, zd-.15), .18, .3, 'metal_grey')
    for k in range(14): y = y0+.2+k*(y1-y0-.4)/13; b.beam((x0, y, zd+.03), (x1, y, zd+.03), .08, .06, 'metal_galv')
    for i in range(3):
        a = x0+.1+i*3.33; b.box((a, y0, zd+.06), (a+3.2, y0+3.6, zd+1.35), 'metal_white', .04); b.box((a+.02, y0+3.75, zd+.06), (a+3.18, y1, zd+1.15), 'metal_white', .04)
        for s in range(3): b.box((a+.1+s*1.02, y0-.03, zd+.15), (a+1.06+s*1.02, y0, zd+1.2), 'metal_louvre_dark'); [b.box((a+.12+s*1.02, y0-.06, zd+.2+q*.12), (a+1.04+s*1.02, y0-.02, zd+.25+q*.12), 'metal_galv_dirty') for q in range(8)]
        for s in range(4): b.box((a, y0+.9*s+.88, zd+1.35), (a+3.2, y0+.9*s+.91, zd+1.375), 'metal_galv')
        for q in range(2):                                         # goose-neck risers and lids
            X, Y = a+.8+q*1.5, y0+5.2+q*2.6; b.cyl((X, Y, zd+1.15), (X, Y, zd+1.35), .36, 'metal_galv', 20); b.cyl((X, Y, zd+1.35), (X, Y, zd+1.42), .42, 'metal_grey', 20); b.tube([(X+.1, Y, zd+1.3), (X+.1, Y, zd+2.2), (X+.1, Y-.9, zd+2.2), (X+.1, Y-.9, zd+1.15)], .085, 'metal_white', 10)
        b.tube([(a+2.8, y1-.2, zd+1.1), (a+2.8, y1-.2, zd+1.7), (a+2.8, y0+4.1, zd+1.7), (a+2.8, y0+4.1, zd+1.3)], .10, 'metal_galv', 10)
        for s in range(5): b.box((a, y0+3.75+s*1.5, zd+1.15), (a+3.2, y0+3.78+s*1.5, zd+1.175), 'metal_galv')
    b.box((-44.3, 12.0, ZR), (-42.5, 18.6, ZR+2.0), 'metal_white', .05); [b.box((-44.32, 12.6+k*1.55, ZR+.2), (-44.30, 13.9+k*1.55, ZR+1.8), 'metal_galv_dirty') for k in range(4)]; b.box((-44.36, 11.94, ZR+1.98), (-42.44, 18.66, ZR+2.06), 'metal_galv', .02)
    for x in (-37.3, -35.5): b.box((x, 8.8, ZR+.35), (x+1.6, 10.9, ZR+1.75), 'metal_white', .05); b.box((x+.1, 8.77, ZR+.5), (x+1.5, 8.8, ZR+1.6), 'metal_louvre_dark'); b.box((x+.05, 8.9, ZR+.02), (x+1.55, 10.8, ZR+.35), 'metal_grey')
    b.obj('mid_plant', c)
    K.put('chiller_bank', c, t(-41.3, 53.0, 12.2), 22, w=6.2, d=5.0, h=1.7, n=(3, 2)); K.put('tank_steel', c, t(-52.6, 43.2), 23, r=1.55, h=3.1, leg=1.9, cage=False, courses=4); K.put('tank_wood', c, t(-53.0, 51.5), 24, r=1.35, h=2.4, leg=1.2, roof='metal', body_mat='metal_galv', cage=False)
    K.put('split_unit', c, t(-27.4, 6.1, z, 12), 25); K.put('split_unit', c, t(-29.3, 5.9, z, -5), 26); K.put('vent_mushroom', c, t(-46.2, 24.5), 27); K.put('vent_mushroom', c, t(-46.4, 30.5), 27, r=.45); K.put('vent_goose', c, t(-45.8, 9.5, z, 60), 28); K.put('turbine', c, t(-46.6, 36.5), 29)
    for k, (x, y) in enumerate(((-44.5, 7.0), (-41, 6.1), (-32.5, 6.8), (-46.3, 18), (-31, 26.5), (-28.5, 10.8), (-51, 37.5), (-54, 57), (-50.5, 61), (-45.5, 44.5))): K.put('vent_pipe', c, t(x, y), 30+k % 3, h=.6+.15*(k % 4))
    K.put('bulkhead', c, t(-44.5, 61.6, ZR+.35, 0), 31, w=2.6, d=3.0, h=2.2, mat_wall='stucco_cream'); K.put('hatch', c, t(-29.6, 30.5), 32, open=True); K.put('skylight_pyramid', c, t(-52.6, 57.2), 33, w=1.8); K.put('condenser', c, t(-51.8, 38.4, z, 10), 34); K.put('condenser', c, t(-50.5, 38.5, z, 10), 35)
    K.put('elec_box', c, t(-47.6, 40.0, z, 90), 36); K.put('pallet', c, t(-45.9, 5.6, z, 24), 37); K.put('crates', c, t(-33.8, 5.7, z, 10), 38); K.put('cable_spool', c, t(-48.0, 45.2), 39); K.put('tarp', c, t(-35.2, 27.2, z, 14), 40); K.put('plank_pile', c, t(-43.8, 26.3, z, 80), 41); K.put('sandbags', c, t(-29.5, 8.4), 42); K.put('bucket_junk', c, t(-44.2, 10.1), 43)
    K.duct_run(c, [(-35.6, 37.5, ZR+1.1), (-35.6, 43.6, ZR+1.1), (-41.0, 43.6, ZR+1.1), (-41.0, 47.3, ZR+1.1)], .9, .6, 44, floor=z); K.duct_run(c, [(-36.2, 24.0, ZR+1.4), (-36.2, 28.8, ZR+1.4)], 1.2, .8, 45, floor=z)
    K.pipe_run(c, [(-46.6, 45.8, ZR+.35), (-46.6, 24.0, ZR+.35), (-44.8, 22.0, ZR+.35), (-41.4, 22.0, ZR+.35)], .08, 3, 46, floor=z); K.pipe_run(c, [(-31.6, 15, ZR+.3), (-27.2, 15, ZR+.3), (-27.2, 5.0, ZR+.3)], .06, 2, 47, floor=z); K.pipe_run(c, [(-31.3, 34.5, ZR+.3), (-26.5, 34.5, ZR+.3), (-26.5, 13.5, ZR+.3)], .07, 2, 48, floor=z)
    K.cable_run(c, [(-43, 19, z+.01), (-44.8, 23, z+.01), (-45.1, 29.5, z+.01)], n=4, seed=49); K.cable_run(c, [(-30.8, 16.5, z+.01), (-28.6, 18.8, z+.01), (-28.4, 23.5, z+.01)], n=5, seed=50); K.cable_run(c, [(-55, 37, z+.01), (-54.2, 47, z+.01), (-50.4, 50, z+.01)], n=3, seed=51)
    K.debris(c, [(-48, 4.5), (-26, 4.5), (-26, 46), (-48, 46)], z+.005, .7, 52, avoid=[(-45.5, 29, -35.5, 36.5), (-41.4, 12.4, -31, 24), (-38, 8.5, -33.5, 11.2)]); K.debris(c, [(-55.3, 36), (-49, 36), (-49, 65), (-55.3, 65)], z+.005, .9, 53, avoid=[(-54.5, 41, -50.5, 53.5)]); K.debris(c, [(-56.2, 6.5), (-49, 6.5), (-49, 11), (-56.2, 11)], ZP+.155, .7, 57); K.debris(c, [(-56, 27.7), (-49, 27.7), (-49, 34.6), (-56, 34.6)], ZP+.155, .6, 58); K.debris(c, [(-25.2, 12.6), (-18.6, 12.6), (-18.6, 30), (-25.2, 30)], z-.03, .5, 54)
    K.ladder(c, (-38.6, 47.0, ZR), (-38.6, 47.0, 13.3), seed=55); K.railing(c, [(-48.9, 57, 12.65), (-48.9, 47.6, 12.65)], .9, 56)


def build():
    c = collection('mid'); r = rng('mid'); b = MB('mid'); front(b, c, r); theatre(b, c, r); west_side(b, c, r); back_and_east(b, c, r); roofs(b, c, r); b.obj('mid_block', c); plant(c, r)
