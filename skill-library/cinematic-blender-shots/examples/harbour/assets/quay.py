"""Quay apron: cast slabs with open joints, cope beam, crane rails, bollards, fenders, drains, paint, lamp posts, trucks, people, sea."""
from lib.core import *
from assets import kit_roof as K, stacks, vehicles as V
def lamp_post(h=12.0, arms=2):
    b = MB(('lamp', h, arms)); b.cyl((0, 0, 0), (0, 0, .5), .30, 'concrete_dirty', 12); b.cyl((0, 0, .5), (0, 0, h), .13, 'metal_galv', 10, .07); b.box((-.14, -.2, .7), (.14, -.1, 1.5), 'metal_galv_dirty', .01)
    for s in ((-1, 1)[:arms]): b.tube([(0, 0, h-.4), (s*.6, 0, h+.25), (s*2.1, 0, h+.42)], .045, 'metal_galv', 7, .5); b.box((s*1.8, -.17, h+.34), (s*2.75, .17, h+.50), 'metal_grey', .03); b.box((s*1.95, -.13, h+.30), (s*2.65, .13, h+.345), 'hb_sodium')
    return b.mesh(f'lamp{h:.0f}_{arms}')
def high_mast(h=27.0):
    b = MB('mast'); b.box((-1.2, -1.2, 0), (1.2, 1.2, .7), 'concrete_dirty', .04); b.cyl((0, 0, .7), (0, 0, h), .36, 'metal_galv', 14, .15); b.ring((0, 0, h-.3), 1.5, 1.38, .12, 'metal_galv', 20)
    for k in range(8):
        a = k*45; m = T(0, 0, h-.25) @ R(a); b.beam((m @ [0, 0, 0, 1])[:3], (m @ [1.5, 0, 0, 1])[:3], .06, .06, 'metal_galv'); m2 = m @ T(1.75, 0, -.1) @ R(35, 'y'); b.box((-.12, -.3, -.22), (.14, .3, .22), 'metal_grey', .02, m2); b.box((.142, -.26, -.18), (.15, .26, .18), 'hb_flood', 0, m2)
    b.cyl((0, 0, h), (0, 0, h+1.6), .02, 'metal_galv', 5); b.cyl((0, 0, h+.1), (0, 0, h+.35), .09, 'hb_tail', 8); return b.mesh('high_mast')
def tractor(load=True, v=0):
    """Terminal tractor with skeletal trailer, front at +Y."""
    b = MB(('tug', v)); D = 'metal_black'; P = 'hb_safety' if v % 2 else 'paint_yellow'
    for s in (-1, 1): b.ibeam((s*.45, -13.2, 1.05), (s*.45, 1.0, 1.05), .16, .34, 'paint_red' if v % 2 else 'metal_grey', .02)
    for y in (-13, -9, -5, -1, .8): b.box((-1.2, y-.11, 1.0), (1.2, y+.11, 1.22), 'metal_grey', .01)
    for y in (-12.2, -10.9, -.2, 4.1):
        for s in (-1, 1): b.cyl((s*.72, y, .52), (s*1.2, y, .52), .52, 'rubber_black', 20); b.cyl((s*1.16, y, .52), (s*1.215, y, .52), .28, 'metal_white', 12)
    b.box((-.5, -.8, .7), (.5, 5.0, 1.0), D); b.box((-1.2, 3.1, .75), (1.2, 5.2, 1.35), P, .05); b.box((-1.15, 3.2, 1.35), (.15, 4.9, 2.95), P, .06); b.box((-1.05, 4.905, 1.75), (.05, 4.93, 2.75), 'veh_glass_tint'); b.box((-1.165, 3.5, 1.8), (-1.152, 4.7, 2.75), 'veh_glass_tint'); b.box((.152, 3.5, 1.8), (.165, 4.7, 2.75), 'veh_glass_tint')
    b.box((.25, 3.2, 1.35), (1.15, 4.8, 1.75), D, .04); b.cyl((.95, 3.1, 1.3), (.95, 3.1, 3.2), .07, 'metal_galv', 8); b.cyl((-.5, 4, 2.95), (-.5, 4, 3.15), .10, 'hb_beacon', 10)
    for s in (-1, 1): b.box((s*.75, 5.2, .95), (s*1.08, 5.225, 1.15), 'hb_head'); b.box((s*.8, -13.3, .95), (s*1.12, -13.26, 1.1), 'hb_tail')
    return b.mesh(f'tractor{v}')
def worker(v):
    b = MB(('man', v)); r = b.r; st = .16 + .1*r.random()
    for s in (-1, 1): b.cyl((s*.09, s*st, 0), (s*.09, 0, .88), .062, 'hb_cloth', 7, .085); b.box((s*.09-.05, s*st-.08, 0), (s*.09+.05, s*st+.17, .09), 'rubber_black', .02); b.tube([(s*.22, 0, 1.42), (s*.29, -s*.07, 1.14), (s*.26, .10-s*.06, .90)], .047, 'hb_hivis', 6)
    b.cyl((0, 0, .84), (0, 0, 1.30), .155, 'hb_hivis', 10, .20); b.cyl((0, 0, 1.30), (0, 0, 1.50), .20, 'hb_hivis', 10, .08); b.cyl((0, 0, 1.48), (0, .01, 1.60), .06, 'hb_cloth', 7); b.ring((0, 0, 1.02), .185, .17, .05, 'plastic_white', 10)
    V.ell(b, (0, .01, 1.66), (.085, .10, .12), 'terracotta', 8); V.ell(b, (0, .01, 1.72), (.125, .145, .10), 'hb_helmet', 8); return b.mesh(f'man{v}')
def reachstacker(c, m):
    b = MB('reach'); P = 'paint_yellow'; b.box((-1.6, -3.6, 1.0), (1.6, 3.2, 1.9), P, .08); b.box((-1.5, -4.2, .9), (1.5, -3.2, 2.5), P, .15)
    for y, r_, w in ((2.4, .85, 1.0), (-2.6, .72, .6)):
        for s in (-1, 1): b.cyl((s*1.25, y, r_), (s*(1.25+w), y, r_), r_, 'rubber_black', 22); b.cyl((s*(1.22+w), y, r_), (s*(1.27+w), y, r_), r_*.5, 'metal_white', 12)
    b.box((-1.5, -1.5, 1.9), (-.1, .4, 3.7), P, .06); b.box((-1.42, .402, 2.4), (-.18, .42, 3.55), 'veh_glass_tint'); b.box((-1.52, -1.3, 2.4), (-1.502, .2, 3.55), 'veh_glass_tint')
    b.beam((.5, -3.4, 2.9), (.5, 5.4, 7.0), .62, .80, P, bevel=.03); b.beam((.5, 3.5, 6.1), (.5, 7.2, 7.8), .48, .62, 'metal_grey'); b.beam((.5, 1.4, 1.7), (.5, 2.8, 5.4), .2, .2, 'metal_galv'); b.box((-3.0, 6.9, 5.5), (3.0, 7.6, 5.9), P, .03); b.box((.2, 6.9, 5.8), (.8, 7.5, 7.7), P)
    b.cyl((-.8, -1, 3.7), (-.8, -1, 3.95), .10, 'hb_beacon', 10); [b.box((s*1.1, 3.2, 1.4), (s*1.4, 3.23, 1.65), 'hb_head') for s in (-1, 1)]
    b.obj('reachstacker', c, m); place(stacks.mesh(12.19, 4), m @ T(0, 7.3, 2.85) @ R(90), c)
def build():
    c = collection('quay'); r = rng('quay'); b = MB('slabs'); b.box((-600, -120, -5), (-.02, 1500, -.06), 'interior_dark', skip='z')
    for x in np.arange(-138, -1.5, 6.0):
        for y in np.arange(30, 432, 6.0): z = r.normal(0, .004); b.box((x+.014, y+.014, -.3), (min(x+6, -1.6)-.014, y+5.986, z), 'hb_quay', .012, None, None, 'z')
    b.quad((-600, -120, -.035), (-.5, -120, -.035), (-.5, 30, -.035), (-600, 30, -.035), 'hb_quay'); b.quad((-600, 432, -.035), (-.5, 432, -.035), (-.5, 1500, -.035), (-600, 1500, -.035), 'hb_quay'); b.quad((-600, 30, -.035), (-138, 30, -.035), (-138, 432, -.035), (-600, 432, -.035), 'hb_quay'); b.obj('slabs', c)
    b = MB('cope')
    for y in np.arange(20, 470, 5.0): b.box((-1.58, y+.012, -1.6), (.12, y+4.988, .20+r.normal(0, .004)), 'concrete_clean', .03); b.quad((-.52, y+.1, .212), (-.12, y+.1, .212), (-.12, y+4.9, .212), (-.52, y+4.9, .212), 'paint_yellow_worn')
    b.box((-.6, 20, -5), (0, 470, -1.6), 'concrete_dirty')
    for x in (-3.5, -28.0):                                                                                                   # crane rails in their slots
        b.box((x-.22, 20, .002), (x+.22, 470, .012), 'metal_rust_dark'); b.box((x-.04, 20, .0), (x+.04, 470, .055), 'metal_alu')
    for x, m, w in ((-31.2, 'paint_yellow_worn', .16), (-8.3, 'paint_white_worn', .12), (-13.2, 'paint_white_worn', .12), (-18.1, 'paint_white_worn', .12), (-23.0, 'paint_white_worn', .12)):
        for y in np.arange(32, 430, 6.0): b.box((x-w/2, y+.05, .008), (x+w/2, y+(5.9 if w > .15 else 3.1), .014), m)
    for x0 in stacks.BLOCKS:
        for x in (x0-.5, x0+16.2): [b.box((x-.08, y, .008), (x+.08, y+5.6, .014), 'paint_yellow_worn') for y in np.arange(112, 345, 6.0)]
    for y in np.arange(36, 430, 18.): b.box((-25.9, y-.5, .006), (-25.3, y+.5, .02), 'metal_rust_dark'); [b.box((-25.86, y-.46+k*.1, .02), (-25.34, y-.42+k*.1, .028), 'interior_dark') for k in range(10)]
    b.obj('cope', c)
    b = MB('boll'); b.cyl((0, 0, .18), (0, 0, .26), .42, 'metal_rust_dark', 16); b.cyl((0, 0, .26), (0, 0, .72), .20, 'paint_yellow', 14, .17); b.cyl((0, 0, .70), (.1, 0, .90), .31, 'paint_yellow', 14, .26); B = b.mesh('bollard'); instances('bollards', [B], [T(-.95, y, .02) for y in np.arange(27.5, 460, 15)], c)
    b = MB('fend'); b.box((.02, -.85, -3.4), (.25, .85, -.1), 'metal_black', .02); [b.cyl((.2, y, -1.3), (1.15, y, -1.3), .42, 'rubber_black', 14) for y in (-.4, .4)]; b.box((1.15, -1.0, -3.3), (1.45, 1.0, .1), 'rubber_black', .05); [b.box((1.45, y-.1, -3.2), (1.48, y+.1, 0), 'metal_white') for y in (-.6, 0, .6)]
    b.tube([(.1, .8, .1), (.6, .9, -.4), (1.3, .8, .05)], .035, 'metal_rust_dark', 5); F = b.mesh('fender'); instances('fenders', [F], [T(0, y, 0) for y in np.arange(35, 460, 12.5)], c)
    instances('lamps', [lamp_post(12., 2), lamp_post(12., 1)], [T(-33.2, y, 0) for y in np.arange(62, 420, 33)] + [T(x, 108.5, 0) @ R(90) for x in (-60, -110)] + [T(-58.2, y, 0) for y in (66, 94)], c, [0]*11 + [0, 0, 1, 1])
    instances('masts', [high_mast()], [T(x, y, 0) for x, y in ((-59.0, 160), (-59.0, 262), (-85.4, 206), (-112, 160), (-112, 285))], c)
    tr = [(-10.8, 104, 180, 0), (-15.6, 168, 180, 1), (-20.5, 146, 0, 0), (-15.6, 232, 180, 1), (-20.5, 262, 0, 0), (-36.2, 196, 180, 1), (-35.6, 88, 4, 0)]; TM = [tractor(v=0), tractor(v=1)]
    instances('tractors', TM, [T(x, y, .03) @ R(a) for x, y, a, _ in tr], c, [v for *_, v in tr]); instances('loads', [stacks.mesh(12.19, v) for v in (0, 2, 4)], [T(x, y, 1.27) @ R(a) @ T(0, -6.9, 0) for x, y, a, _ in tr[:5]], c, [0, 1, 2, 1, 0])
    reachstacker(c, T(-41.0, 152, .02) @ R(95))
    for k, x, y, a, col in (('pickup', -26.5, 74, 92, (.70, .70, .68)), ('van', -53.6, 90, -86, (.74, .74, .72)), ('pickup', -44, 235, 90, (.5, .2, .02)), ('box', -58.5, 52, 90, (.70, .70, .68))): V.put(k, c, T(x, y, .02) @ R(a), col, 1)
    P = [(-25.2, 77.5), (-24.4, 78.1), (-6.2, 92), (-5.5, 93.2), (-2.2, 84), (-22.5, 118), (-9.2, 121), (-7.9, 121.7), (-6.5, 149), (-30.6, 99), (-31.4, 98.2), (-56, 79), (-23, 171), (-5.8, 190), (-46, 108), (-38, 137)]
    instances('men', [worker(i) for i in range(6)], [T(x, y, .02) @ R(r.uniform(0, 360)) for x, y in P] + [T(x, y, z) @ R(a) for x, y, z, a in ((15.2, 72.0, 11.6, 200), (16.1, 71.2, 11.6, 60), (9.6, 81.5, 11.6, 120), (24.6, 77.0, 11.6, 10), (-74.6, 66.9, 10.14, 140), (-73.6, 55.2, 10.14, 30))], c)
    b = MB('cones'); b.box((-.2, -.2, 0), (.2, .2, .04), 'rubber_black', .01); b.cyl((0, 0, .04), (0, 0, .75), .15, 'hb_safety', 12, .03); b.cyl((0, 0, .36), (0, 0, .50), .10, 'plastic_white', 12, .075); instances('cones', [b.mesh('cone')], [T(*p, .02) for p in ((-27.4, 82), (-24.6, 82.6), (-22, 82.4), (-20, 80), (-5.4, 112), (-5.4, 115), (-5.4, 139), (-5.4, 142), (-29.5, 110), (-29.5, 113))], c)
    for i, (x, y) in enumerate(((-29.8, 66), (-30.1, 69), (-6.1, 71), (-6.3, 74), (-30, 122), (-5.9, 160))): K.put(('pallet', 'crates', 'cable_spool', 'pallet', 'crates', 'plank_pile')[i], c, T(x, y, .02) @ R(17*i), seed=i % 3)
    K.debris(c, [(-32, 58), (-2, 58), (-2, 180), (-32, 180)], .02, .035, 'apron', 0.0)
    t = MB('timber'); [t.box((-.6+i*.152, -2.4+t.r.normal(0, .03), .16+j*.062), (-.6+i*.152+.146, 2.4+t.r.normal(0, .03), .16+j*.062+.056), 'wood_plank') for i in range(8) for j in range(13)]; [t.box((-.6, y, .0), (.6, y+.1, .15), 'wood_plank') for y in (-1.9, -.05, 1.8)]; [t.box((-.615, y, .15), (.625, y+.03, .985), 'metal_black') for y in (-1.5, 1.5)]; t = t.mesh('timber')
    M = [T(-45.8+i*1.5+r.normal(0, .05), 68+k*5.3+r.normal(0, .1), .02+j*1.0) @ R(r.normal(0, 1)) for i in range(5) for k in range(3) for j in range(int(r.integers(1, 4)))]; instances('timber', [t], M, c)
    q = MB('coil'); q.ring((0, 0, 0), .78, .34, 1.35, 'metal_alu', 30); [q.box((.74*math.cos(a)-.03, .74*math.sin(a)-.03, -.01), (.80*math.cos(a)+.03, .80*math.sin(a)+.03, 1.36), 'metal_black') for a in (0, 2.1, 4.2)]; instances('coils', [q.mesh('coil')], [T(-59.4+i*1.75, 70+k*2.0, .80) @ R(90, 'x') @ R(r.uniform(0, 360)) for i in range(2) for k in range(7)], c)
    f = MB('fork'); f.box((-.6, -1.2, .35), (.6, .9, 1.15), 'hb_safety', .08); f.box((-.62, -1.6, .4), (.62, -1.1, 1.35), 'metal_dark', .12); [f.cyl((s*.45, y, .33), (s*.68, y, .33), .33, 'rubber_black', 16) for s in (-1, 1) for y in (-1, .75)]; [f.beam((s*.5, y, 1.1), (s*.46, y*.75, 2.15), .06, .06, 'metal_black') for s in (-1, 1) for y in (-.95, .8)]; f.box((-.52, -.8, 2.15), (.52, .68, 2.2), 'metal_black'); [f.box((s*.35-.06, 1.0, .1), (s*.35+.06, 1.1, 2.9), 'metal_grey') for s in (-1, 1)]; [f.box((s*.3-.06, 1.1, .12), (s*.3+.06, 2.25, .17), 'metal_black') for s in (-1, 1)]; f.cyl((0, -.7, 2.2), (0, -.7, 2.36), .07, 'hb_beacon', 8); f.cyl((0, -.35, 1.2), (0, -.2, 1.75), .19, 'hb_hivis', 8, .15); f.cyl((0, -.2, 1.78), (0, -.2, 2.02), .11, 'hb_helmet', 8)
    instances('forks', [f.mesh('fork')], [T(x, y, .02) @ R(a) for x, y, a in ((-50.6, 73.5, 80), (-48.6, 91, -20), (-41.5, 86.5, 150))], c)
    b = MB('sea'); b.quad((-.1, -200, -3), (6000, -200, -3), (6000, 7000, -3), (-.1, 7000, -3), 'hb_sea'); b.quad((-6000, 1500, -.2), (0, 1500, -.2), (0, 7000, -.2), (-6000, 7000, -.2), 'hb_sea'); b.obj('sea', c)
