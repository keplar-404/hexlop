"""Contact sheet of the roof kit: rows of props on a roof floor. KIT env var picks a page, e.g. KIT=tanks ./preview.sh kit_test ..."""
import os
import math
from lib.core import *
from assets import kit_roof as K


def _floor(c, w, d, mt='roof_silver'):
    b = MB('kt')
    b.box((-w/2, -d/2, -.3), (w/2, d/2, 0), mt)
    b.obj('kt_floor', c)


def tanks(c):
    _floor(c, 60, 40)
    K.put('tank_wood', c, T(-9, 0))
    K.put('tank_wood', c, T(-2.5, 0), 1, roof='shingle', r=1.9, h=3.6)
    K.put('tank_steel', c, T(7, 1))


def plant(c):
    _floor(c, 60, 40)
    K.put('cooling_tower', c, T(-9, 0))
    K.put('cooling_tower', c, T(-1, 1), 1, w=6.4, d=4.2, h=3.2, nx=2, ny=1, frame='cage')
    K.put('chiller_bank', c, T(6.5, -1))
    K.put('fan', c, T(6, 4.5), r=1.7)
    K.put('fan', c, T(10.5, 4.5), r=.9, guard=True)


def build():
    c = collection('kit_test')
    page = os.environ.get('KIT', 'tanks')
    globals()[page](c)
    spin_check(c)
    import bpy
    for o in c.objects:
        if o.parent is None and o.name.split('.')[0] in K.KINDS:
            print(f'  {o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons):,} tris')


def _grid(c, items, dx=3.2, dy=3.4, nx=8):
    ny = math.ceil(len(items)/nx)
    _floor(c, nx*dx + 2, ny*dy + 2)
    for i, (k, p) in enumerate(items):
        K.put(k, c, T((i % nx - (nx-1)/2)*dx, ((ny-1)/2 - i//nx)*dy), p.pop('seed', 0), **p)


def ac(c):
    _grid(c, [('rtu', {}), ('rtu', dict(seed=1, fans=1, w=1.8, d=3.2, h=1.35)), ('condenser', {}), ('split_unit', {}), ('window_ac', {}), ('exhaust_hood', {}),
              ('hvac_duct_stub', {}), ('elec_box', {})], 3.4, 6, 4)


def vents(c):
    _grid(c, [(k, {}) for k in ('skylight_ridge', 'skylight_pyramid', 'hatch', 'vent_goose', 'vent_mushroom', 'vent_pipe', 'turbine', 'stack', 'bulkhead', 'sat_dish',
                                'whips', 'tv_aerial')], 4.2, 5.4, 4)


def junk(c):
    _grid(c, [(k, {}) for k in ('pallet', 'bucket_junk', 'plank_pile', 'tarp', 'gas_bottle', 'crates', 'sandbags', 'bird_spikes', 'cable_spool', 'ac_pad')], 3.8, 4, 5)


def mast(c):
    _floor(c, 60, 60)
    K.put('lattice_mast', c, T(-5, 0))
    K.put('lattice_mast', c, T(5, 3), 1, h=16, square=False, panels=6, drums=3)


def runs(c):
    _floor(c, 30, 24)
    K.duct_run(c, [(-13, -8, .9), (-6, -8, .9), (-6, -2, .9), (-6, -2, 2.6), (-2, -2, 2.6)], .8, .55, floor=0)
    K.pipe_run(c, [(-13, -10, .3), (-3, -10, .3), (-3, -5, .3), (2, -5, .3)], .09, 3, floor=0)
    K.pipe_run(c, [(-1, -8, .9), (5, -8, .9), (5, -8, 0)], .07, 2, 1, floor=0, insul=True)
    K.cable_run(c, [(-13, -11.2, 0), (-1, -11.2, 0), (2, -7, 0)], n=6)
    K.cable_run(c, [(6, -11, 0), (13, -11, 0), (13, -5, 0)], n=8, tray=True)
    K.railing(c, [(7, -9.5, 0), (12, -9.5, 0), (12, -5, 0)])
    K.railing(c, [(7, -6, 0), (10, -6, 0), (10, -4, 0), (7, -4, 0)], closed=True, bars=.4, toe=False)
    K.steel_grid(c, (-13, 1, 0), 2, 2, 3, 3.5, 3)
    K.truss(c, (-5, 3, 4), (3, 3, 4), 1.3)
    K.trestle(c, 4.2, 8, 6, matrix=T(8, 4))
    K.ladder(c, (0, 9, 0), (0, 9, 6), True)
    K.parapet_cap(c, [(-14, -11.6, 0), (14, -11.6, 0), (14, 11.4, 0), (-14, 11.4, 0)], closed=True)
    K.debris(c, [(-13.5, -11), (13.5, -11), (13.5, 11), (-13.5, 11)], 0, 1.5, avoid=[(5.5, 0, 10.5, 8.5)])


def shot(c):
    """Kit props at their solved positions on P1 / P2 / BOX / TOWER, for a size check against refs/ungraded.png."""
    b = MB('ktb')
    for lo, hi in (((32.5, -121.3, 95), (45, -107.3, 113)), ((47.6, -128.2, 60), (72, -106, 113)), ((22, -175, 60), (48, -97, 95.5)), ((18, -97, 60), (61.7, -50.8, 85)),
                   ((-100, -131.3, 60), (-50, -20, 120.5))):
        b.box(lo, hi, 'roof_silver')
    b.obj('ktb', c)
    K.put('tank_wood', c, T(36.5, -118.8, 113), 0, r=1.95, leg=2.8, h=3.8)
    K.put('tank_wood', c, T(41.6, -118.8, 113), 1, r=1.95, leg=2.8, h=3.8)
    K.put('tank_wood', c, T(51, -111.2, 113), 2, r=2.3, h=4.6, leg=3.6, roof='metal')
    K.put('cooling_tower', c, T(54.2, -120.4, 113), 0, w=4.8, d=5.8, h=2.9, fan_r=1.45, frame=None, fan_at=(.75, 1.0))
    K.trestle(c, 4.2, 11, 5.2, matrix=T(30.5, -112.2, 95.5))
    K.put('tank_wood', c, T(35, -80, 85), 3, leg=4.5, h=4.8, body_mat='metal_galv_dirty', roof='metal')
    K.put('lattice_mast', c, T(-60, -70, 120.5))
    K.put('tank_steel', c, T(-58, -104, 120.5))
    K.debris(c, [(33, -121), (44.5, -121), (44.5, -108), (33, -108)], 113, 2)
    K.debris(c, [(48, -128), (70, -128), (70, -107), (48, -107)], 113, 1.5)


def spin_check(c):
    """Every rotor must turn at one constant rate over the whole shot."""
    for o in c.objects:
        if o.animation_data:
            f = K._fcurves(o.animation_data.action)[0]
            d = [f.evaluate(k + 1) - f.evaluate(k) for k in range(241)]
            assert max(d) - min(d) < 1e-4 and abs(d[0]) > .05, (o.name, min(d), max(d))


def every(c):
    """Robustness page: every kind with three seeds plus the unusual parameter paths."""
    import time
    _floor(c, 130, 130)
    ks = [(k, dict(seed=s)) for k in sorted(K.KINDS) for s in range(3)]
    ks += [('cooling_tower', dict(intake='xy', frame='cage', w=7, d=7, nx=2, ny=2)), ('cooling_tower', dict(intake='x', frame=None, w=3, d=3, h=2.4, hoops=False)),
           ('chiller_bank', dict(w=3, d=9, h=3, n=(1, 5), hoops=True)), ('chiller_bank', dict(n=4)), ('hatch', dict(open=True)), ('tank_steel', dict(r=1.6, h=3, courses=3)),
           ('tank_wood', dict(leg=4.5, cage=False, pipes=False)), ('lattice_mast', dict(square=False, h=9, panels=0, drums=0)), ('pallet', dict(n=5)), ('fan', dict(r=.4))]
    for i, (k, p) in enumerate(ks):
        s, t = p.pop('seed', 0), time.time()
        K.put(k, c, T((i % 12 - 5.5)*10, (i//12 - 5.5)*10) @ R(17*i), s, **p)
        if s == 0:
            print(f'   {k} {p or ""} {K.tris(k, s, **p):,} tris  {time.time() - t:.2f}s')
