"""Moored feeder ship: lofted hull with flare and rake, forecastle gear, hatches, deck cargo, lashing bridges, accommodation block, mooring lines."""
from lib.core import *
from assets import kit_roof as K, stacks
from assets.vehicles import text, ell
CX, HB, Y0, Y1, ZD, ZF = 17.4, 15.2, 61.0, 290.0, 8.5, 11.6
def ss(a, b, x): t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*(3-2*t)
def stem(z): return 66.5 - 5.5*np.clip((z+3)/15, 0, 1.1)
def hw(y, z): s = y-stem(z); L = 47-21*np.clip((z+3)/15, 0, 1); f = 1-np.power(1-np.clip(s/L, 0, 1), 2.25); return HB*f*(1-.10*ss(262, 290, y)*(1-ss(-1, 6, z)))
def ztop(y): return ZD + (ZF+1.15-ZD)*(1-ss(91, 93.5, y))
def hull(b):
    y = np.r_[61.0 + 34*np.linspace(0, 1, 56)**1.7, np.linspace(97, Y1, 60)]; t = np.linspace(0, 1, 22)
    for s in (-1, 1):
        V = np.array([[(CX + s*hw(max(yy, stem(z)+.0), z), max(yy, stem(z)), z) for z in -3.4 + t*(ztop(yy)+3.4)] for yy in y]); m, n = V.shape[:2]; k = (np.arange(m-1)[:, None]*n + np.arange(n-1)).ravel(); F = np.stack([k, k+1, k+n+1, k+n], 1); F = F if s > 0 else F[:, ::-1]
        F = F[:, ::-1]; P = V.reshape(-1, 3); uv = np.stack([P[:, 1], P[:, 2]+3.4], -1)[F]; b.add(P, F, 'hb_hull', uv, .5, True)
        e = [(CX+s*(hw(yy, ztop(yy))-.02), max(yy, stem(ztop(yy))), ztop(yy)+.03) for yy in y]; b.tube(e, .10, 'hb_crane_white', 6, .01)
        e = [(CX+s*(hw(yy, ZD-.6)+.03), yy, ZD-.6) for yy in y if yy > 64.5]; b.tube(e, .09, 'hb_hull', 6, .01)
        # inside of the forecastle bulwark
        q = [yy for yy in y if 61.5 < yy < 92]; I = np.array([[(CX+s*max(hw(yy, z)-.12, 0), yy, z) for z in (ZF, ZF+1.1)] for yy in q]).reshape(-1, 3); k = np.arange(len(q)-1)*2; F = np.stack([k, k+1, k+3, k+2], 1); b.add(I, F if s > 0 else F[:, ::-1], 'hb_crane_white', None, .4)
        [b.add([(CX+s*max(hw(yy, ZF)-e, 0), yy, ZF+h) for e, h in ((.16, 0), (.62, 0), (.30, 1.0), (.16, 1.0))], [(0, 1, 2, 3), (3, 2, 1, 0)], 'hb_crane_white') for yy in np.arange(64, 91, 1.2)]
    d = [(CX-hw(yy, ZF), yy) for yy in np.linspace(61.6, 93, 30)]; b.prism(d + [(2*CX-x, yy) for x, yy in d[::-1]], ZF-.1, ZF, 'hb_deck'); b.box((CX-HB+.3, 92.8, ZD), (CX+HB-.3, 93, ZF), 'hb_crane_white')
    b.quad((CX-HB, 93, ZD), (CX+HB, 93, ZD), (CX+HB, Y1, ZD), (CX-HB, Y1, ZD), 'hb_deck'); b.quad((CX+HB, Y1, -3.4), (CX-HB, Y1, -3.4), (CX-HB, Y1, ZD), (CX+HB, Y1, ZD), 'hb_hull')
    text(b, 'NORDVIK LINE', stacks.face(CX-HB-.03, 176, 3.6, 'W'), 4.4, 'hb_mark', 1.25, .02)
    def onhull(s, y, z, h, wide=1.0):                                                                                        # lettering wrapped onto the flare, port side
        t = MB('t'); text(t, s, np.eye(4), h, 'hb_mark', wide, .02)
        for V, F, *_ in t.b: yy, zz = y-V[:, 0], z+V[:, 1]; b.add(np.c_[CX-hw(yy, zz)-.035, yy, zz], F, 'hb_mark', None, .5)
    onhull('NORDVIK STAR', 78.6, 9.7, 1.45, 1.15)
    for k in range(9): onhull(str(12-k), 69.6, 5.6-k*.85, .42); onhull('-', 70.3, 5.6-k*.85+.42, .05, 6)
    N = lambda y, z: T(CX-hw(y, z), y, z) @ R(-math.degrees(math.atan2(hw(y+.5, z)-hw(y-.5, z), 1.0)))                         # frame on the plating: local -X points outboard
    m = N(84.5, 7.2); b.ring((0, 0, 0), .75, .42, .22, 'metal_black', 22, m @ T(-.05, 0, 0) @ R(-90, 'y')); b.cyl((m @ [-.03, 0, 0, 1])[:3], (m @ [-.10, 0, 0, 1])[:3], .44, 'interior_dark', 18)
    q = lambda *p: (m @ [*p, 1])[:3]; b.beam(q(-.28, 0, .1), q(-.30, 0, -2.0), .28, .30, 'metal_black'); b.beam(q(-.32, -1.05, -2.1), q(-.32, 1.05, -2.1), .42, .42, 'metal_black', bevel=.05)
    for e in (-1, 1): b.add([q(-.34, e*.62, -2.0), q(-.34, e*1.12, -2.0), q(-.40, e*1.02, -.55), q(-.16, e*.62, -2.0), q(-.16, e*1.12, -2.0)], [(0, 1, 2), (2, 1, 0), (3, 2, 4), (4, 2, 3), (0, 2, 3), (3, 2, 0), (1, 4, 2), (2, 4, 1)], 'metal_black')
    for e in np.linspace(0, 1, 7): b.box((CX-HB-.06, 108+e*130-.06, ZD-2.6), (CX-HB, 108+e*130+.06, ZD-.6), 'metal_rust_dark')
def foredeck(b, c):
    for s in (-1, 1):
        x = CX+s*4.0; b.box((x-1.9, 73.0, ZF), (x+1.9, 75.6, ZF+.35), 'metal_green', .03)
        for q in (-1.2, 0, 1.2): b.cyl((x+q-.5, 74.3, ZF+1.15), (x+q+.5, 74.3, ZF+1.15), .52, 'hb_rope' if q else 'metal_green', 16); [b.cyl((x+q+e-.05, 74.3, ZF+1.15), (x+q+e+.05, 74.3, ZF+1.15), .85, 'metal_green', 18) for e in (-.5, .5)]
        b.box((x-1.8, 75.0, ZF+.35), (x-.9, 76.0, ZF+1.6), 'metal_green', .05); b.tube([(x, 73.6, ZF+.9), (x*.75+CX*.25, 70, ZF+.12), (x*.7+CX*.3, 67.6, ZF+.1)], .12, 'metal_rust_dark', 6)
        for yy, w in ((68.5, 3.4), (79.5, 9.2), (86.5, 11.6)): [b.cyl((CX+s*w, yy+q, ZF), (CX+s*w, yy+q, ZF+.95), .24, 'metal_black', 12) for q in (-.5, .5)]; b.box((CX+s*w-.4, yy-1, ZF), (CX+s*w+.4, yy+1, ZF+.1), 'metal_black')
        b.box((CX, 89.2, ZF), (CX+s*.1, 89.4, ZF+2.4), 'hb_crane_white'); b.add([(CX, 87.6, ZF), (CX+s*12.4, 90.8, ZF), (CX+s*12.4, 91.0, ZF+2.5), (CX, 87.9, ZF+2.9)], [(0, 1, 2, 3)] if s > 0 else [(3, 2, 1, 0)], 'hb_crane_white'); [b.beam((CX+s*q, 88.8+q*.26, ZF), (CX+s*q, 88.2+q*.26, ZF+2.5), .08, .4, 'hb_crane_white') for q in np.arange(1, 12, 1.8)]
    for s in (-1, 1):                                                                                                        # breakwater: plate seams, top rail, freeing ports
        e0, e1 = np.array([CX+s*.1, 87.5, ZF]), np.array([CX+s*12.4, 90.7, ZF]); [b.beam(e0+(e1-e0)*t, e0+(e1-e0)*t+[0, .22-.04*t, 2.72-.3*t], .07, .05, 'hb_crane_white', (0, 1, 0)) for t in np.linspace(.02, .98, 9)]
        b.cyl(e0+[0, .28, 2.95], e1+[0, .25, 2.55], .07, 'paint_yellow', 8); [b.beam(e0+(e1-e0)*(t-.035)+[0, -.04, .22], e0+(e1-e0)*(t+.035)+[0, -.04, .22], .05, .26, 'interior_dark') for t in (.2, .45, .7, .92)]
    b.cyl((CX, 82, ZF), (CX, 82, ZF+13), .34, 'hb_crane_white', 12, .18); b.box((CX-1.6, 81.6, ZF+9.5), (CX+1.6, 82.4, ZF+9.62), 'hb_crane_white'); [b.box((CX+q-.2, 81.4, ZF+9.62), (CX+q+.2, 81.7, ZF+9.95), 'hb_flood') for q in (-1.2, 1.2)]; b.cyl((CX, 82, ZF+13), (CX, 82, ZF+13.3), .12, 'hb_flood', 8)
    b.box((CX-1.1, 79, ZF), (CX+1.1, 81.2, ZF+.9), 'hb_crane_white', .05); [b.cyl((CX+q, 69.8, ZF), (CX+q, 69.8, ZF+.25), .7, 'hb_rope', 14) for q in (-1.8, 1.6)]
    for s in (-1, 1):
        for p in ([(CX+s*1.4, 72.4), (CX+s*7.4, 78.6), (CX+s*11.4, 88.0)], [(CX+s*2.4, 92.0), (CX+s*2.4, 76.4), (CX+s*6.4, 76.4)]): b.tube([(x, y, ZF+.14) for x, y in p], .05, 'hb_crane_white' if s > 0 else 'metal_galv', 6); [b.box((x-.1, y-.1, ZF), (x+.1, y+.1, ZF+.12), 'metal_black') for x, y in p]
        b.box((CX+s*5.4-.35, 80.4, ZF), (CX+s*5.4+.35, 81.6, ZF+1.1), 'hb_crane_white', .04); b.box((CX+s*8.4-.5, 84.6, ZF), (CX+s*8.4+.5, 85.6, ZF+.55), 'hb_crane_white', .04); b.box((CX+s*3.0-.06, 64.5, ZF+.004), (CX+s*3.0+.06, 72.2, ZF+.010), 'paint_yellow_worn')
        b.ring((CX+s*9.4, 82.0, ZF), .62, .22, .22, 'hb_rope', 18); b.ring((CX+s*6.2, 71.4, ZF), .55, .2, .18, 'hb_rope', 18)
    for y in np.arange(66, 92, 2.6): b.box((CX-max(hw(y, ZF)-.7, 0), y-.02, ZF+.002), (CX+max(hw(y, ZF)-.7, 0), y+.02, ZF+.012), 'hb_deck')
    for x, yy, k, s in ((CX-6, 84, 'vent_mushroom', 1), (CX+6, 84, 'vent_mushroom', 1), (CX-2.8, 78, 'vent_goose', 2), (CX+7.2, 78.2, 'crates', 1)): K.put(k, c, T(x, yy, ZF), seed=s)
def cargo(b, c):
    M, Wh, r = [], [], rng('deck'); hi = [1, 2, 0, 3, 4, 4, 3, 4, 2, 4]
    for k in range(10):
        y0 = 101.5+14.3*k; b.box((CX-13.9, y0-.2, ZD), (CX+13.9, y0+12.4, ZD+1.7), 'hb_crane_white', .05); [b.box((CX-13.7+q*9.2, y0-.1, ZD+1.7), (CX-13.7+q*9.2+9.0, y0+12.3, ZD+2.1), 'hb_deck', .04) for q in range(3)]
        [b.box((CX-13.9+q, y0-.3, ZD+.1), (CX-13.8+q, y0-.2, ZD+1.6), 'hb_crane_white') for q in np.arange(.5, 27.6, 1.5)]
        for i in range(11):
            n = int(np.clip(hi[k] + r.integers(-1, 1), 0, 4)) if hi[k] else (2 if i > 7 else 1 if i > 5 else 0)
            for j in range(n): M.append(T(CX-12.5+i*2.5, y0+6.1, ZD+2.12+j*2.61) @ R(180*(r.random() < .2))); Wh.append(int(r.integers(0, 8)))
        y = y0+13.25                                                                                                         # lashing bridge
        if k < 9:
            for x in np.linspace(CX-13.7, CX+13.7, 7): b.box((x-.16, y-.4, ZD), (x+.16, y+.4, ZD+7.4), 'metal_green', .02)
            for z in (ZD+4.7, ZD+7.3): b.box((CX-14, y-.5, z), (CX+14, y+.5, z+.10), 'metal_green'); [b.cyl((CX-14, y+q, z+h), (CX+14, y+q, z+h), .022, 'paint_yellow', 5) for q in (-.48, .48) for h in (.55, 1.05)]; [b.cyl((x, y-.48, z), (x, y-.48, z+1.05), .02, 'paint_yellow', 5) for x in np.arange(CX-14, CX+14.1, 2)]
    instances('deckcargo', [stacks.mesh(12.19, v) for v in range(8)], np.array(M), c, Wh)
def house(b, c):
    y0, y1 = 248.5, 263.0; W = 'hb_crane_white'; z = ZD
    for k in range(8):
        w = 14.6 if k < 2 else 12.6; h = 2.85; yf = y0 + (0 if k < 7 else .6); b.box((CX-w, yf, z), (CX+w, y1, z+h), W, .05); b.box((CX-w-.25, yf-.9, z+h-.12), (CX+w+.25, y1+.4, z+h), W, .02)
        if 1 <= k < 7:
            for x in np.arange(CX-w+1.2, CX+w-1, 2.05): b.box((x-.36, yf-.05, z+1.0), (x+.36, yf, z+1.95), 'metal_grey'); b.quad((x-.29, yf-.06, z+1.07), (x+.29, yf-.06, z+1.07), (x+.29, yf-.06, z+1.88), (x-.29, yf-.06, z+1.88), 'hb_cabin' if b.r.random() < .28 else 'glass_tower')
            [b.cyl((CX-w-.2, yf-.85, z+h+q), (CX+w+.2, yf-.85, z+h+q), .022, W, 5) for q in (.5, 1.0)]; [b.cyl((x, yf-.85, z+h), (x, yf-.85, z+h+1), .02, W, 5) for x in np.arange(CX-w, CX+w+.1, 1.6)]
            b.box((CX-w-.02, yf+2, z+1.05), (CX-w, yf+2.8, z+1.9), 'glass_tower'); b.box((CX-w-.02, yf+6, z+1.05), (CX-w, yf+6.8, z+1.9), 'glass_tower')
        if k == 7: [b.quad((x-.82, yf-.06, z+1.0), (x+.82, yf-.06, z+1.0), (x+.82, yf-.12, z+2.3), (x-.82, yf-.12, z+2.3), 'glass_tower') for x in np.arange(CX-w+1, CX+w-.4, 1.82)]; b.box((CX-HB-.6, yf+.4, z-.1), (CX+HB+.6, yf+3.6, z+1.15), W, .04); [b.box((CX+s*(HB-1.2)-1.5, yf+.6, z+2.5), (CX+s*(HB-1.2)+1.5, yf+3.4, z+2.7), W, .03) for s in (-1, 1)]
        for s in (-1, 1): b.beam((CX+s*(w+.15), y0+3+6*(k % 2), z), (CX+s*(w+.15), y0+9-6*(k % 2), z+h), .7, .12, W) if k < 7 else None
        z += h
    for x, yy, h in ((CX, 252.5, 8.5), (CX-5, 255, 3.2), (CX+4, 256, 4.0)): b.cyl((x, yy, z), (x, yy, z+h), .22, W, 10, .10)
    for q in (3.5, 5.5): b.box((CX-2.2, 252.3, z+q), (CX+2.2, 252.7, z+q+.12), W); b.box((CX-1.7, 251.9, z+q+.3), (CX+1.7, 252.1, z+q+.55), W, .03)
    b.cyl((CX, 252.5, z+8.5), (CX, 252.5, z+8.9), .12, 'hb_flood', 8); [ell(b, (CX+q, 256, z+3.6), (.8, .8, .9), 'kit_radome', 14) for q in (-5, 4)]
    b.box((CX-3.6, 266, ZD), (CX+3.6, 274, z+3), 'hb_hull', .15); b.box((CX-3.65, 265.95, z-2), (CX+3.65, 274.05, z), W); [b.cyl((CX+q, 270, z+3), (CX+q, 270.6, z+5), .42, 'metal_black', 12) for q in (-1.5, 0, 1.5)]
    ell(b, (CX-HB+.2, 258, ZD+9), (1.5, 4.0, 1.35), 'hb_safety', 18); b.box((CX-HB-.2, 256.5, ZD+9.8), (CX-HB+.9, 259.5, ZD+10.9), 'hb_safety', .2); [b.beam((CX-14.2, yy, ZD+6), (CX-HB-.2, yy, ZD+12.2), .25, .35, W) for yy in (255, 261)]
def rope(b, p0, p1, sag, r=.042):
    t = np.linspace(0, 1, 18)[:, None]; P = np.array(p0)*(1-t) + np.array(p1)*t; P[:, 2] -= sag*4*(t*(1-t))[:, 0]; b.tube(P, r, 'hb_rope', 6, .001)
def build():
    c = collection('ship'); b = MB('hull'); hull(b); b.obj('hull', c); b = MB('gear'); foredeck(b, c); cargo(b, c); house(b, c)
    def lead(y): x = CX-hw(y, ZF+.45); b.box((x-.10, y-.32, ZF+.14), (x+.22, y+.32, ZF+.78), 'metal_black', .05); return x-.14
    for (yy, w, zz), by, sg in (((67.6, 9.2, 12.3), 42.5, 1.0), ((69.2, 9.2, 12.3), 57.5, .8), ((75.0, 9.2, 12.3), 57.5, .6), ((76.4, 9.2, 12.3), 72.5, .4), ((88.0, 11.6, 12.3), 117.5, .7), ((100, 15.1, 8.6), 132.5, .5), ((240, 15.1, 8.6), 207.5, .6), ((284, 14.8, 8.6), 312.5, .9)): (rope(b, (lead(yy), yy, ZF+.45), (-.95, by, .72), sg), rope(b, (lead(yy)+.3, yy, ZF+.45), (CX-w, 79.5 if yy < 84 else 86.5, ZF+.7), .0)) if yy < 92 else rope(b, (CX-w-.15, yy, zz), (-.95, by, .72), sg)
    a, e = np.array([CX-HB-.6, 96.5, ZD+.1]), np.array([-1.6, 113.5, .5])                                                   # gangway
    b.beam(a, e, .9, .16, 'metal_alu'); [b.beam(a+[q, 0, h], e+[q, 0, h], .04, .04, 'metal_alu') for q in (-.42, .42) for h in (.55, 1.05)]; [b.beam(a+(e-a)*t+[q, 0, 0], a+(e-a)*t+[q, 0, 1.05], .035, .035, 'metal_alu') for q in (-.42, .42) for t in np.linspace(0, 1, 14)]
    b.obj('gear', c); [K.railing(c, [(CX+s*(HB-.25), 95, ZD), (CX+s*(HB-.25), 246, ZD)], 1.05, 0, False, 0, 1.8, False, 'hb_crane_white') for s in (-1, 1)]
    K.pipe_run(c, [(CX-HB+.9, 96, ZD+.25), (CX-HB+.9, 246, ZD+.25)], .09, 2, 1, None, ZD)
