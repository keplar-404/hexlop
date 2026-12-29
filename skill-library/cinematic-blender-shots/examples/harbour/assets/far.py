"""Depth behind the fog: silos, sheds, a second ship at anchor, breakwater with a light, tug, hills, gulls."""
from lib.core import *
from assets import stacks
from assets.vehicles import text
def gull(k):
    b = MB(('gull', k)); a = (-.28, .10, .34, .02)[k]; u = (.1, -.25, .3, .15)[k]
    b.cyl((0, -.26, 0), (0, .12, 0), .05, 'hb_gull', 8, .085); b.cyl((0, .12, 0), (0, .30, .02), .085, 'hb_gull', 8, .03); b.cyl((0, .30, .02), (0, .36, .01), .018, 'paint_yellow', 5, 0); b.add([(-.07, -.26, 0), (.07, -.26, 0), (.12, -.42, 0), (-.12, -.42, 0)], [(0, 1, 2, 3)], 'hb_gull')
    for s in (-1, 1): p = np.array([s*.33, .10, .33*math.tan(u)+.02]); q = p+[s*.40, -.14, .40*math.tan(a)]; b.add([(s*.05, .12, .03), (s*.05, -.12, .03), p-[0, .20, 0], p+[0, .04, 0], q-[0, .03, 0], q], [(0, 1, 2, 3), (3, 2, 4, 5)], 'hb_gull'); b.add([q, q-[0, .03, 0], q+[s*.16, -.10, .0]], [(0, 1, 2)], 'hb_gull_tip')
    return b.mesh(f'gull{k}')
def shed(b, r, i, x, y, w, d, h):
    """Gabled transit shed: sheet strips on the roof, rooflights, ridge vents, pilasters, roller doors, bay numbers."""
    x0, x1, y0, y1 = x-w/2, x+w/2, y-d/2, y+d/2; b.box((x0, y0, 0), (x1, y1, h), 'hb_sheet', rnd=.42, skip='Zz'); b.add([(x0, y0, h), (x1, y0, h), (x, y0, h+4)], [(0, 1, 2)], 'hb_sheet', None, .42)
    for q in np.arange(y0, y1-.5, 2.0):
        for s in (-1, 1): k = r.random(); m_ = 'glass_skylight' if int(q-y0) % 12 == 6 else 'metal_galv' if k < .5 else 'metal_galv_dirty' if k < .93 else 'metal_rust'; e = np.array([x+s*(w/2+.6), q, h+.0-.05]); t = np.array([x, q, h+4.05]); b.add([t, t+[0, 1.97, 0], e+[0, 1.97, 0], e], [(0, 1, 2, 3)] if s > 0 else [(3, 2, 1, 0)], m_); b.beam(t+[0, 0, .05], e+[0, 0, .05], .08, .08, 'metal_galv')
        if int(q-y0) % 10 == 0: b.cyl((x, q+1, h+4), (x, q+1, h+5.3), .55, 'metal_galv', 12); b.cyl((x, q+1, h+5.3), (x, q+1, h+5.6), .85, 'metal_galv', 12, .2)
    for q in np.arange(y0, y1+.1, 6.0): b.box((x1-.02, q-.2, 0), (x1+.25, q+.2, h), 'metal_green')
    for n, q in enumerate(np.arange(y0+6, y1-4, 12.0)): b.box((x1, q-2.6, 0), (x1+.12, q+2.6, 5.6), 'metal_grey'); b.box((x1+.12, q-2.3, 0), (x1+.14, q+2.3, 5.2 if (n+i) % 3 else 1.6), 'interior_dark' if (n+i) % 3 == 0 else 'metal_louvre_dark'); b.box((x1, q-3, 6.1), (x1+2.4, q+3, 6.25), 'metal_galv_dirty'); b.box((x1+.8, q-.7, 5.95), (x1+1.2, q+.7, 6.08), 'hb_flood')
    for n, q in enumerate(np.arange(x0+7, x1-5, 11.0)): b.box((q-2.6, y0-.12, 0), (q+2.6, y0, 5.6), 'metal_grey'); b.box((q-2.3, y0-.14, 0), (q+2.3, y0-.12, 5.2), 'metal_louvre_dark'); b.box((q-.7, y0-1.0, 6.2), (q+.7, y0-.6, 6.35), 'hb_flood'); b.box((q-3, y0-2.2, 6.4), (q+3, y0, 6.52), 'metal_galv_dirty')
    for q in np.arange(x0+1, x1, 1.0): b.box((q-.1, y0-.05, 6.6), (q+.1, y0, h), 'hb_sheet', 0, None, .42)
    text(b, 'SHED %d' % (8+i), stacks.face(x, y0-.06, h-1.3+1.6, 'S'), 1.7, 'hb_mark', 1.2, .03)
def build():
    c = collection('far'); r = rng('far'); b = MB('far')
    for i in range(9):
        x = -330+i*13.2; b.cyl((x, 560, 0), (x, 560, 36), 6.2, 'concrete_dirty', 28); b.cyl((x, 560, 36), (x, 560, 39), 6.2, 'concrete_dirty', 28, 1.6)
    b.box((-322, 556, 41), (-224, 564, 45), 'hb_sheet'); b.box((-222, 552, 0), (-206, 570, 58), 'concrete_dirty'); b.beam((-206, 560, 52), (-150, 560, 14), 3, 2.6, 'hb_sheet'); [b.beam((x, 560, 0), (x, 560, 52-(x+206)*.68), .8, .8, 'hb_sheet') for x in (-192, -176, -160)]; b.cyl((-128, 590, 0), (-128, 590, 66), 2.6, 'brick_red', 22, 1.6)
    for i, (x, y, w, d, h) in enumerate(((-200, 120, 46, 70, 13), (-204, 212, 50, 90, 15), (-206, 320, 48, 80, 12), (-84, 392, 60, 40, 14), (-150, 380, 44, 36, 10))): shed(b, r, i, x, y, w, d, h)
    for x in np.arange(95, 620, 2.6): b.cbox((x+r.normal(0, .4), 470+r.normal(0, 2.2), -2.2+r.uniform(0, 1.3)), r.uniform(2.2, 4.6, 3), 'concrete_dirty', .2, r.uniform(0, 90))
    b.cyl((95, 470, -1), (95, 470, 13), 2.2, 'hb_crane_white', 18, 1.6); b.cyl((95, 470, 13), (95, 470, 13.3), 2.6, 'metal_grey', 18); b.cyl((95, 470, 13.3), (95, 470, 15.4), 1.1, 'hb_sodium', 14); b.cyl((95, 470, 15.4), (95, 470, 17), 1.5, 'paint_red', 14, 0)
    ox, oy = 66, 150                                                                                                        # a second ship lying off in the fog
    b.add([(x+ox, y+oy, z) for x, y, z in ((150, 270, -3.4), (186, 270, -3.4), (168, 252, -3.4), (148, 275, 9), (188, 275, 9), (168, 246, 11), (148, 400, 9), (188, 400, 9), (150, 400, -3.4), (186, 400, -3.4))], [(0, 2, 5, 3), (2, 1, 4, 5), (0, 3, 6, 8), (1, 9, 7, 4), (3, 4, 7, 6)], 'hb_hull'); b.add([(x+ox, y+oy, z) for x, y, z in ((148, 275, 9), (188, 275, 9), (168, 246, 11))], [(0, 1, 2)], 'metal_dark')
    for k in range(7): b.box((155+ox+(k > 4), 376+oy, 9+k*3), (181+ox-(k > 4), 388+oy, 12+k*3), 'hb_crane_white', .05); b.box((154+ox, 375+oy, 11.8+k*3), (182+ox, 389+oy, 12+k*3), 'hb_crane_white'); b.quad((156+ox, 375.9+oy, 10+k*3), (180+ox, 375.9+oy, 10+k*3), (180+ox, 375.9+oy, 11+k*3), (156+ox, 375.9+oy, 11+k*3), 'glass_tower')
    b.cyl((168+ox, 381+oy, 30), (168+ox, 381+oy, 40), .4, 'hb_crane_white', 8); b.cyl((168+ox, 262+oy, 10), (168+ox, 262+oy, 26), .5, 'hb_crane_white', 8); b.box((164+ox, 390+oy, 9), (172+ox, 396+oy, 32), 'hb_safety')
    M = [T(151.5+ox+i*2.6, 290+oy+k*13.6, 9.6+j*2.6) for k in range(6) for i in range(14) for j in range(int(np.clip(2.6+1.6*math.sin(k*1.9)+r.normal(0, .6), 0, 5)))]; instances('farcargo', [stacks.mesh(12.19, v) for v in range(8)], M, c)
    t = MB('tug'); h = np.array([(-3.4, -9), (3.4, -9), (4.2, 4), (2.6, 10), (0, 12.6), (-2.6, 10), (-4.2, 4)]); t.prism(h, -1, 1.9, 'metal_black'); t.prism(h*.94, 1.9, 2.2, 'hb_deck'); t.box((-2.6, -2, 2.2), (2.6, 6, 4.8), 'hb_crane_white', .08); t.box((-2, .4, 4.8), (2, 4.6, 7.2), 'hb_crane_white', .08); t.box((-2.03, .6, 5.7), (2.03, 4.63, 6.7), 'veh_glass_tint'); t.cyl((-1.5, -1.2, 4.8), (-1.5, -1.2, 8), .45, 'hb_safety', 12); t.cyl((1.5, -1.2, 4.8), (1.5, -1.2, 8), .45, 'hb_safety', 12); t.cyl((0, 2, 7.2), (0, 2, 13), .1, 'hb_crane_white', 6); t.cyl((0, 2, 12.2), (0, 2, 12.5), .16, 'hb_flood', 8)
    for k in range(16): a = k/16*2*np.pi; t.cyl((4.2*math.cos(a), 1+10.5*math.sin(a), 1.2), (4.2*math.cos(a)+.05, 1+10.5*math.sin(a), 1.8), .42, 'rubber_black', 8)
    t.obj('tug', c, T(92, 196, -3) @ R(152))
    u = np.linspace(0, 1, 90); hgt = 70*np.abs(np.sin(u*5.1+.7))*np.linspace(1, .25, 90)+np.array([r.random()*4 for _ in u]); V = np.vstack([np.c_[-1400+u*2600, np.full(90, 1700), np.full(90, -5)], np.c_[-1400+u*2600, np.full(90, 1760), hgt+8]]); i = np.arange(89); b.add(V, np.stack([i, i+1, i+91, i+90], 1), 'soil'); b.obj('far', c)
    g = collection('gulls'); P = [(r.normal(-2, 26), r.uniform(48, 150), r.uniform(20, 52)) for _ in range(26)] + [(r.normal(30, 9), r.uniform(70, 110), r.uniform(16, 34)) for _ in range(9)]; instances('gullflock', [gull(k) for k in range(4)], [T(*p) @ R(r.normal(60, 50)) @ R(r.normal(0, 16), 'y') @ S(1.15) for p in P], g)
