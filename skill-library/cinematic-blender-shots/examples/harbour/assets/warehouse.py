"""Transit shed: brick plinth, ribbed sheet walls, roller doors with canopies, glazed roof monitor, and a roof crowded with plant, ducts, pipes, junk and puddles."""
from lib.core import *
from assets import kit_roof as K, stacks
from assets.vehicles import text
X0, X1, Y0, Y1, Z = -106.0, -64.0, 44.0, 102.0, 11.0; MX0, MX1, MY0, MY1, MZ = -93.0, -83.5, 50.0, 97.0, 14.2
def walls(b, c):
    b.box((X0, Y0, 0), (X1, Y1, 1.5), 'brick_red', skip='zZ'); b.box((X0+.05, Y0+.05, 1.5), (X1-.05, Y1-.05, Z), 'hb_sheet', rnd=.42, skip='zZ'); b.box((X0-.06, Y0-.06, 1.5), (X1+.06, Y1+.06, 1.68), 'concrete_dirty', .02)
    doors = [(50, 1), (60.5, 0), (71, 1), (81.5, 1), (92, 0)]
    for y in np.arange(Y0+.15, Y1, .32):
        if not any(d-2.6 < y < d+2.6 for d, _ in doors): b.box((X1-.05, y-.07, 1.68), (X1+.0, y+.07, Z-.5), 'hb_sheet', 0, None, .42)
        elif True: b.box((X1-.05, y-.07, 5.6), (X1+.0, y+.07, Z-.5), 'hb_sheet', 0, None, .42)
    for x in np.arange(X0+.15, X1, .32): b.box((x-.07, Y0, 1.68), (x+.07, Y0+.05, Z-.5), 'hb_sheet', 0, None, .42)
    for y in np.arange(Y0+.2, Y1+.1, 5.25): b.box((X1-.02, y-.14, 0), (X1+.16, y+.14, Z-.3), 'metal_green'); b.cyl((X1+.26, y+.34, .2), (X1+.26, y+.34, Z-.4), .065, 'metal_galv', 8)
    for d, o in doors:
        z = 5.2; b.box((X1-.02, d-2.5, 0), (X1+.10, d-2.25, z+.2), 'paint_yellow', .01); b.box((X1-.02, d+2.25, 0), (X1+.10, d+2.5, z+.2), 'paint_yellow', .01); b.box((X1-.02, d-2.5, z), (X1+.30, d+2.5, z+.5), 'metal_grey', .02)
        lo = .0 if o else 3.4; b.box((X1-.10, d-2.25, 0), (X1-.06, d+2.25, z), 'interior_dark' if not o else 'metal_grey'); [b.box((X1-.06, d-2.25, q), (X1-.02, d+2.25, q+.17), 'metal_grey', .0) for q in np.arange(lo, z, .19)]
        b.box((X1, d-3.0, 5.9), (X1+2.6, d+3.0, 6.02), 'metal_galv_dirty', .02); [b.beam((X1, d+s*2.8, 7.4), (X1+2.5, d+s*2.8, 6.05), .05, .05, 'metal_galv') for s in (-1, 1)]; b.box((X1+.9, d-.6, 5.82), (X1+1.2, d+.6, 5.895), 'hb_flood')
        text(b, '%d' % (1+int((d-50)/10.5)), stacks.face(X1+.18, d+3.4, 4.2, 'E'), 1.5, 'hb_mark', 1., .03); [b.cyl((X1+.7, d+s*2.7, 0), (X1+.7, d+s*2.7, 1.1), .11, 'paint_yellow', 10) for s in (-1, 1)]
    text(b, 'SHED 7', stacks.face(X1+.18, 76.2, 8.7, 'E'), 1.7, 'hb_mark', 1.3, .03)
def roof(b, c):
    r = rng('shedroof')
    b.quad((X0, Y0, Z-.9), (X1, Y0, Z-.9), (X1, Y1, Z-.9), (X0, Y1, Z-.9), 'roof_tar')
    for x in np.arange(X0+.4, X1-1, 2.02):                                                                                  # felt in separate strips, a few new ones
        for y in np.arange(Y0+.4, Y1-1, 8.2): b.box((x, y, Z-.9), (min(x+2.0, X1-.4), min(y+8.17, Y1-.4), Z-.880+r.random()*.004), r.choice(['roof_membrane_grey', 'roof_tar', 'roof_tar', 'roof_silver'], p=[.46, .30, .19, .05]), skip='z')
    K.parapet_cap(c, [(X0+.2, Y0+.2, Z-.9), (X1-.2, Y0+.2, Z-.9), (X1-.2, Y1-.2, Z-.9), (X0+.2, Y1-.2, Z-.9)], .4, .95, 'brick_red', 'limestone', 3, True)
    b.box((MX0, MY0, Z-.9), (MX1, MY1, Z+.1), 'hb_sheet', skip='z'); b.box((MX0, MY0, MZ-.35), (MX1, MY1, MZ), 'hb_sheet')
    for y in np.arange(MY0, MY1-.1, 1.57):                                                                                   # monitor glazing, pane by pane
        for x, n in ((MX0, -1), (MX1, 1)):
            b.box((x-.05, y-.04, Z+.1), (x+.05, y+.04, MZ-.35), 'metal_white'); t = r.uniform(-.02, .02); q = [(x, y+.04, Z+.1), (x, y+1.53, Z+.1), (x+n*t, y+1.53, MZ-.35), (x+n*t, y+.04, MZ-.35)]; b.quad(*(q if n > 0 else q[::-1]), 'hb_cabin' if r.random() < .10 else 'glass_window')
    for x in np.arange(MX0, MX1+.1, 1.583): b.box((x-.05, MY0-.05, Z+.1), (x+.05, MY0+.05, MZ-.35), 'metal_white'); (x < MX1-.2) and b.quad((x+.05, MY0, Z+.1), (x+1.53, MY0, Z+.1), (x+1.53, MY0, MZ-.35), (x+.05, MY0, MZ-.35), 'glass_window')
    cx = (MX0+MX1)/2
    for y in np.arange(MY0-.4, MY1+.3, 1.02):                                                                                # low pitched sheet roof with lapped sheets
        for s in (-1, 1): a = np.array([cx, y, MZ+1.2]); e = np.array([cx+s*(MX1-cx+.5), y, MZ+.02+r.random()*.012]); b.beam(a+[0, .51, 0], e+[0, .51, 0], .995, .03, r.choice(['metal_galv', 'metal_galv_dirty', 'metal_rust'], p=[.45, .45, .10]), (0, 0, 1)); b.beam(a+[0, 0, .04], e+[0, 0, .04], .05, .05, 'metal_galv')
    b.beam((cx, MY0-.4, MZ+1.27), (cx, MY1+.3, MZ+1.27), .5, .05, 'metal_galv'); b.box((MX0, MY0-.02, MZ), (MX1, MY0+.02, MZ+.1), 'hb_sheet'); b.prism([(MX0, 0), (MX1, 0), (cx, 1.2)], 0, .05, 'hb_sheet') if False else b.add([(MX0, MY0, MZ), (MX1, MY0, MZ), (cx, MY0, MZ+1.18)], [0, 1, 2], 'hb_sheet')
def plant(c):
    z = Z-.88; r = rng('plant'); P = lambda k, x, y, a=0, s=1, dz=0, **q: K.put(k, c, T(x, y, z+dz) @ R(a), seed=s, **q)
    P('cooling_tower', -69.8, 62.5, 0, 1, .35); P('rtu', -76.4, 57.5, 90, 1); P('rtu', -76.4, 63.6, 90, 2); P('rtu', -69.6, 72.4, 90, 1); P('chiller_bank', -71.0, 80.2, 90, 1); P('chiller_bank', -71.0, 85.2, 90, 1); P('tank_wood', -68.8, 93.5, 0, 1, r=2.0, h=3.8, leg=2.2); P('tank_steel', -77.4, 93.0, 0, 1, r=2.1, h=4.2, leg=1.8)
    P('bulkhead', -79.2, 72.5, 180, 1, mat_wall='brick_red'); P('lattice_mast', -79.9, 80.2, 0, 1, h=15, w=.95, panels=3, drums=3); P('sat_dish', -67.2, 56.0, 200, 1); P('sat_dish', -67.0, 67.8, 150, 1)
    for i, y in enumerate(np.arange(52, 99, 6.1)): P('turbine', -81.7, y, 0, i % 3); P('vent_mushroom', -66.2, y+1.7, 0, i % 3)
    for k, x, y, a, s in (('skylight_ridge', -73.2, 52.4, 90, 1), ('skylight_ridge', -73.2, 49.2, 90, 1), ('skylight_pyramid', -80.2, 87.0, 0, 1), ('skylight_pyramid', -80.2, 66.3, 0, 1), ('hatch', -75.0, 77.4, 0, 1), ('stack', -74.4, 88.4, 0, 1), ('exhaust_hood', -74.8, 71.0, 90, 1), ('condenser', -66.9, 76.2, 0, 1), ('condenser', -66.9, 77.6, 0, 2), ('condenser', -68.2, 76.9, 0, 1), ('elec_box', -78.3, 68.8, 90, 1),
                          ('tarp', -71.6, 67.6, 20, 1), ('pallet', -78.6, 60.4, 15, 1), ('plank_pile', -66.5, 50.3, 85, 1), ('crates', -79.8, 55.0, 10, 1), ('cable_spool', -79.2, 62.3, 0, 1), ('bucket_junk', -72.5, 75.3, 0, 1), ('gas_bottle', -80.4, 57.8, 0, 1), ('sandbags', -67.0, 88.2, 90, 1), ('whips', -66.2, 99.0, 0, 1), ('tv_aerial', -82.2, 96.5, 0, 1), ('vent_pipe', -76.8, 82.4, 0, 1), ('vent_goose', -75.6, 84.0, 40, 1), ('split_unit', -80.9, 76.6, 90, 1), ('split_unit', -80.9, 78.0, 90, 2), ('hvac_duct_stub', -72.6, 90.0, 0, 1),
                          ('skylight_ridge', -98, 56, 0, 1), ('skylight_ridge', -98, 66, 0, 1), ('rtu', -99.5, 76, 0, 1), ('rtu', -99.5, 86, 0, 2), ('tank_steel', -100, 95, 0, 1)): P(k, x, y, a, s)
    K.duct_run(c, [(-76.4, 60.2, z+1.1), (-72.9, 60.2, z+1.1), (-72.9, 75.6, z+1.1), (-76.6, 75.6, z+1.1), (-76.6, 90.0, z+1.1)], .8, .6, 1, z); K.duct_run(c, [(-69.6, 75.0, z+.9), (-69.6, 77.8, z+.9), (-75.6, 77.8, z+.9)], .6, .45, 2, z)
    K.pipe_run(c, [(-65.6, 47.5, z+.3), (-65.6, 98.0, z+.3)], .10, 3, 1, None, z); K.pipe_run(c, [(-65.6, 60.0, z+.32), (-67.4, 60.0, z+.32)], .08, 2, 2, None, z); K.pipe_run(c, [(-82.6, 49.5, z+.25), (-82.6, 98.5, z+.25)], .07, 2, 3, None, z, insul=True); K.pipe_run(c, [(-82.4, 84.6, z+.3), (-73.5, 84.6, z+.3), (-73.5, 82.2, z+.3)], .07, 2, 4, None, z)
    for i, q in enumerate(([(-80, 80.2), (-78.1, 76), (-78.9, 70.2)], [(-67.4, 68), (-70.5, 69.6), (-72.2, 74.6), (-74.4, 77)], [(-79, 54), (-77.8, 59.6), (-79.2, 64.5), (-78.7, 68.4)])): K.cable_run(c, [(x, y, z+.02) for x, y in q], .018, 5, i)
    K.railing(c, [(-64.9, 46, Z+.2), (-64.9, 100.6, Z+.2)], .75, 1, False, 0, 1.8, False); K.ladder(c, (-63.55, 98.6, 0), (-63.55, 98.6, Z+.9), True, (1, 0, 0), 1)
    K.debris(c, [(MX1+.4, Y0+1), (X1-1, Y0+1), (X1-1, Y1-1), (MX1+.4, Y1-1)], z+.02, .55, 'shed', .05, [(-72.2, 58.8, -67.2, 66.4), (-79.2, 55.8, -73.6, 65), (-70.9, 70, -68.3, 75), (-72.8, 77.5, -69.2, 88)])
def build():
    c = collection('warehouse'); b = MB('shed'); walls(b, c); roof(b, c); b.obj('shed', c); plant(c)
