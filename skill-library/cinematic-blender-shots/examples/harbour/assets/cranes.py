"""Two ship-to-shore gantry cranes: plate girders with stiffeners, portal, bracing, A-frame, stays, machinery house, trolley, cab, ropes, spreader, stairs, bogies, lamps."""
from lib.core import *
from assets import kit_roof as K, stacks
from assets.vehicles import text
XS, XL, ZG = -3.5, -28.0, 37.0; P, Q = 'hb_crane', 'hb_crane_white'
def girder(b, p0, p1, w, h, mat, step=2.4, up=(0, 0, 1)):
    """Welded box girder: body, proud flanges, web stiffeners."""
    m, L = frame(p0, p1, up); k = b.r.random(); b.box((-w/2, -h/2, 0), (w/2, h/2, L), mat, .02, m, k)
    for s in (-1, 1): b.box((-w/2-.07, s*h/2-.03, 0), (w/2+.07, s*h/2+.03, L), mat, 0, m, k)
    for z in np.arange(step, L-.2, step):
        for s in (-1, 1): b.box((s*w/2, -h/2+.04, z-.02), (s*(w/2+.05), h/2-.04, z+.02), mat, 0, m, k)
def walk(b, p0, p1, w, side=(0, 0, 1)):
    """Grating walkway with posts and two rails, p0 to p1 along x or y."""
    p0, p1 = np.array(p0, float), np.array(p1, float); d = p1-p0; L = np.linalg.norm(d); d /= L; n = np.array([-d[1], d[0], 0])
    b.beam(p0, p1, w, .05, 'metal_galv_dirty')
    for s in (-1, 1):
        e = n*s*w/2
        for h in (.55, 1.08): b.cyl(p0+e+[0, 0, h], p1+e+[0, 0, h], .022, 'paint_yellow', 5, caps=False)
        for k in np.arange(0, L+.01, 1.6): b.cyl(p0+e+d*k, p0+e+d*k+[0, 0, 1.08], .022, 'paint_yellow', 5, caps=False)
        b.beam(p0+e+[0, 0, .08], p1+e+[0, 0, .08], .01, .12, 'paint_yellow')
def stairs(b, x, y0, z0, z1, rise=3.6, run=4.4):
    """Zig-zag steel stair against the landside leg."""
    z, s = z0, 1
    while z < z1-.5:
        h = min(rise, z1-z); a = np.array([x, y0 if s > 0 else y0+run, z]); e = np.array([x, y0+run if s > 0 else y0, z+h])
        for o in (-.36, .36):
            b.beam(a+[o, 0, 0], e+[o, 0, 0], .05, .20, 'paint_yellow'); b.cyl(a+[o, 0, 1.0], e+[o, 0, 1.0], .02, 'paint_yellow', 5); [b.cyl(a+(e-a)*t+[o, 0, 0], a+(e-a)*t+[o, 0, 1.0], .018, 'paint_yellow', 5) for t in (0, .33, .66, 1)]
        for t in np.arange(.05, 1, .075): c = a+(e-a)*t; b.box(c-[.34, .13, .015], c+[.34, .13, .015], 'metal_galv_dirty')
        b.box(e-[.5, .75, .03], e+[.5, .75, .03], 'metal_galv_dirty'); z += h; s = -s; x = x
def crane(b, n, trolley, hook, boom=56.0):
    r = b.r; G = 3.3                                                                                                         # G: half spacing of the twin girders
    for x in (XS, XL):
        for s in (-1, 1):
            y = s*9.2; b.box((x-.9, y-3.6, 1.1), (x+.9, y+3.6, 1.9), P, .05)                                                 # bogies: equaliser, trucks, wheels, buffers
            for q in (-2.5, -.85, .85, 2.5): b.cyl((x-.16, y+q, .48), (x+.16, y+q, .48), .43, 'metal_rust_dark', 18); b.box((x-.42, y+q-.62, .42), (x+.42, y+q+.62, 1.05), P, .04); b.cyl((x+.42, y+q, .5), (x+.62, y+q, .5), .2, 'metal_dark', 10)
            b.box((x-.2, y+s*3.6, 1.2), (x+.2, y+s*4.2, 1.6), 'paint_yellow', .03); b.cyl((x, y+s*4.2, 1.4), (x, y+s*4.6, 1.4), .2, 'rubber_black', 10)
            girder(b, (x, y, 1.9), (x, s*8.2, 14.2), 1.25, 1.55, P, 2.0, (0, 1, 0)); girder(b, (x, s*8.2, 14.2), (x, s*(G+1.6), ZG-1.6), 1.10, 1.35, P, 2.0, (0, 1, 0))
            b.box((x-.64, y-.80, 3.0), (x+.64, y+.80, 4.1), Q)
        girder(b, (x, -9.6, 2.7), (x, 9.6, 2.7), 1.1, 1.5, P); girder(b, (x, -8.6, 14.4), (x, 8.6, 14.4), 1.15, 1.7, P); girder(b, (x, -G-2.4, ZG-2.0), (x, G+2.4, ZG-2.0), 1.2, 1.5, P)
    for s in (-1, 1):
        girder(b, (XL, s*8.2, 14.4), (XS, s*8.2, 14.4), 1.0, 1.5, P); b.cyl((XL, s*7.9, 15.2), (XS-.4, s*5.3, ZG-2.6), .40, P, 12); b.cyl((XS, s*7.9, 15.2), (-14, s*6.6, 25.5), .28, P, 10)
        girder(b, (-50, s*G, ZG), (boom, s*G, ZG), .95, 1.9, P, 2.6); b.box((-50, s*G-.06, ZG+.97), (boom, s*G+.06, ZG+1.07), 'metal_alu')                                # twin main girders and trolley rail
        walk(b, (-49, s*(G+1.25), ZG+.45), (boom-1, s*(G+1.25), ZG+.45), .8); [b.beam((x, s*(G+.45), ZG-.3), (x, s*(G+1.65), ZG+.4), .07, .10, P) for x in np.arange(-48, boom, 4)]
        for x in (-46, -38, -16, 8, 18, 30, 42, boom-2): b.box((x-.28, s*(G+1.75)-.14, ZG-.55), (x+.28, s*(G+1.75)+.14, ZG-.25), 'metal_grey', .02); b.box((x-.24, s*(G+1.75)-.11, ZG-.575), (x+.24, s*(G+1.75)+.11, ZG-.55), 'hb_flood')
        top = np.array([XS+1.0, s*1.5, 60.]); girder(b, (XS, s*G, ZG+.9), top, .75, .95, P, 2.4, (0, 1, 0)); girder(b, (XL+6, s*G, ZG+.9), top-[.6, 0, .8], .55, .65, P, 3., (0, 1, 0))
        for x in (22, boom-5): b.cyl(top, (x, s*G, ZG+1.3), .13, P, 8); m = (top+np.array([x, s*G, ZG+1.3]))/2; b.box(m-[.5, .16, .16], m+[.5, .16, .16], P, .02); b.box((x-.6, s*G-.2, ZG+.9), (x+.6, s*G+.2, ZG+1.7), P, .03)
        b.cyl(top, (-44, s*G, ZG+1.2), .12, P, 8)
    for z in (43.5, 50, 56): t = (z-ZG-.9)/(60-ZG-.9); w = G+(1.5-G)*t; b.beam((XS+t, -w, z), (XS+t, w, z), .35, .45, P); b.cyl((XS+t, -w, z), (XS+t+.28, w*.8, z+5.4), .10, P, 8)
    b.box((XS+.1, -2.1, 59.6), (XS+2.0, 2.1, 60.6), P, .05); walk(b, (XS-.4, -2.4, 60.7), (XS-.4, 2.4, 60.7), .8); [b.cyl((XS+1, y, 60.4), (XS+1, y, 61.5), .75, 'metal_grey', 18) for y in (-1, -.5, .5, 1)]; b.cyl((XS+1.4, 0, 60.6), (XS+1.4, 0, 64.5), .04, 'metal_galv', 6); b.cyl((XS+1.4, 0, 64.5), (XS+1.4, 0, 64.8), .10, 'hb_tail', 8)
    for x in np.arange(-48, boom+.1, 8.7): b.box((x-.25, -G, ZG-.75), (x+.25, G, ZG-.25), P, .02)
    b.box((-50.4, -G-.6, ZG-1), (-50, G+.6, ZG+1), P, .03); b.box((boom, -G-.6, ZG-1), (boom+.4, G+.6, ZG+1), P, .03); [b.cyl((boom+.2, y, ZG+1), (boom+.2, y, ZG+1.4), .10, 'hb_tail', 8) for y in (-G, G)]
    x0, x1, z = -46.5, -32.0, ZG+1.15                                                                                        # machinery house on the back reach, with clutter on its own roof
    b.box((x0, -4.6, z), (x1, 4.6, z+5.0), Q, .05); [b.box((x, -4.66, z+.1), (x+.09, 4.66, z+4.9), Q) for x in np.arange(x0+.3, x1, .72)]; b.box((x0-.3, -4.9, z+5.0), (x1+.3, 4.9, z+5.2), 'metal_grey', .03)
    for y in (-4.68, 4.62): [b.box((x, y, z+2.6), (x+1.6, y+.06, z+3.9), 'metal_louvre_dark') for x in (x0+1.2, x0+4.2)]; b.box((x0+7.6, y, z+.1), (x0+8.7, y+.06, z+2.3), 'paint_yellow')
    walk(b, (x0-.2, -5.5, z-.05), (x1+.5, -5.5, z-.05), .9); walk(b, (x0-.2, 5.5, z-.05), (x1+.5, 5.5, z-.05), .9)
    b.box((trolley-3.2, -G-.3, ZG+.95), (trolley+3.2, G+.3, ZG+1.5), 'hb_safety', .04); b.box((trolley-2.2, -1.9, ZG+1.5), (trolley+1.6, 1.9, ZG+3.2), Q, .05); [b.cyl((trolley+q, y-.5, ZG+1.9), (trolley+q, y+.5, ZG+1.9), .5, 'metal_dark', 14) for q in (-2.7, 2.5) for y in (-1.6, 1.6)]; [b.box((trolley+q-.9, -1.95, ZG+3.2), (trolley+q+.1, -.6, ZG+3.75), 'metal_grey', .03) for q in (-1.0, .7)]
    c0 = trolley-5.6; b.box((c0-1.5, -1.3, ZG-4.6), (c0+1.5, 1.3, ZG-2.1), Q, .08); b.box((c0-1.2, -1.32, ZG-4.2), (c0+1.2, -1.30, ZG-2.9), 'veh_glass_tint'); b.box((c0+1.50, -1.1, ZG-4.5), (c0+1.52, 1.1, ZG-2.8), 'veh_glass_tint'); b.box((c0-.5, -.4, ZG-2.35), (c0+.5, .4, ZG-2.12), 'hb_cabin'); [b.beam((c0+q, y, ZG-2.1), (c0+q, y, ZG+1.0), .12, .12, P) for q in (-1.2, 1.2) for y in (-1.1, 1.1)]
    for x in (-2.7, 2.5):
        for y in (-1.9, -1.3, 1.3, 1.9): b.cyl((trolley+x*.98, y, ZG+1.9), (trolley+x*.36, y*1.15, hook+1.7), .024, 'metal_black', 5, caps=False)
    b.box((trolley-1.1, -2.6, hook+.95), (trolley+1.1, 2.6, hook+1.7), 'paint_yellow', .05); b.box((trolley-.35, -6.05, hook+.35), (trolley+.35, 6.05, hook+.85), 'paint_yellow', .03); [b.box((trolley-1.2, y-.16, hook+.02), (trolley+1.2, y+.16, hook+.6), 'paint_yellow', .03) for y in (-5.95, 5.95)]
    stairs(b, XL-1.6, -2.2, 2.7, ZG-1.5); walk(b, (XL-1.6, -2.4, ZG-1.5), (XL-1.6, 4.8, ZG-1.5), 1.0); b.tube([(XS+.9, 8.4, 2.5), (XS+.9, 8.4, 13.4), (XS+.9, 5.4, 34)], .09, 'metal_galv', 6)
    b.cyl((XL-1.9, 9.2, 4.2), (XL-1.2, 9.2, 4.2), 2.1, 'metal_grey', 26); b.ring((XL-1.95, 9.2, 4.2), 2.25, 2.05, .05, 'paint_yellow', 26, R(90, 'y')); b.box((XL+.7, 5.6, 1.9), (XL+1.9, 8.1, 4.3), Q, .04)
    text(b, 'NORDHAVN TERMINAL', stacks.face(-15.8, -8.79, 14.42, 'S'), .95, 'hb_mark', 1.05, .03); text(b, 'STS %d' % n, stacks.face(-35.3, -4.73, z+3.1, 'S'), 1.5, 'hb_crane', 1., .04)
    [text(b, '%d' % n, stacks.face(x, s*9.2-.83, 6.2, 'S'), 1.6, 'hb_mark') for x in (XS, XL) for s in (-1,)]
def build():
    c = collection('cranes')
    for n, y, tr, hk, v in ((4, 137.0, 15.0, 24.5, 4), (5, 223.5, -15.6, 12.0, 2)): b = MB(('sts', n)); crane(b, n, tr, hk); b.obj(f'sts{n}', c, T(0, y, 0)); place(stacks.mesh(12.19, v), T(tr, y, hk-2.6), c)
