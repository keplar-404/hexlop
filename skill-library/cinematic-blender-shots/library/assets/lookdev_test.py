"""Material chart. Not part of the film. Choose what to see with environment variables:
  LOOK=brick_tan,roof_silver   names (default: all)      LOOKSIZE=4|20   block size in metres      LOOK=city   grey-box city with real materials, for colour calibration
Each material gets a block (top, sunlit -X side, shaded -Y side) built from 4 parts with different rnd, and a cylinder. Glass gets a grid of windows.
e.g.  LOOK=brick_tan,brick_red ./preview.sh lookdev_test out/lookdev_1.png --look -9,-12,10,5,2,1 --lens 40"""
import os
from lib.core import *
NAMES = '''brick_tan brick_brown brick_red brick_grey limestone terracotta concrete_clean concrete_dirty concrete_fin stucco_white_dirty stucco_grey stucco_cream
roof_silver roof_tar roof_gravel roof_membrane_grey metal_galv metal_galv_dirty metal_white metal_grey metal_dark metal_black metal_rust metal_rust_dark metal_alu metal_louvre_dark
metal_green paint_yellow paint_red paint_blue wood_tank wood_tank_roof wood_plank rubber_black plastic_white glass_window glass_curtain glass_tower glass_skylight interior_dark
asphalt asphalt_patch concrete_sidewalk pavers_brick paint_white_worn paint_yellow_worn curb_stone manhole soil'''.split()
GLASSY = ('glass_window', 'glass_curtain', 'glass_tower')

def station(b, n, x, y, s):
    if n in GLASSY:
        wall = 'brick_tan' if n == 'glass_window' else 'metal_dark'; b.box((x, y, 0), (x+s, y+s, s), wall); pw, ph = (1.2, 1.9) if n == 'glass_window' else (1.45, 3.3 if s > 10 else 1.7); gap = .35 if n == 'glass_window' else .06
        for i in range(int(s/(pw+gap))):
            for j in range(int(s/(ph+gap))):
                u, v = i*(pw+gap)+gap/2, j*(ph+gap)+gap/2
                b.quad((x+u, y-.02, v), (x+u+pw, y-.02, v), (x+u+pw, y-.02, v+ph), (x+u, y-.02, v+ph), n); b.quad((x-.02, y+u+pw, v), (x-.02, y+u, v), (x-.02, y+u, v+ph), (x-.02, y+u+pw, v+ph), n)
        return
    h = s / 2
    for i in (0, 1):
        for j in (0, 1): b.box((x+i*h, y+j*h, 0), (x+i*h+h-.012, y+j*h+h-.012, s - .0), n, bevel=.02)
    r = .11*s + .12; b.cyl((x+s+r+.2, y+s*.3, 0), (x+s+r+.2, y+s*.3, s*.8), r, n, seg=48)
def city(c):
    b = MB('look_city'); L = [((-100,-131.3,0),(-50,-20,126.5),'concrete_fin','roof_membrane_grey'), ((22,-160,0),(62,-97,95.5),'brick_tan','roof_silver'), ((32.5,-121.3,95.5),(45,-107.3,113),'stucco_white_dirty','roof_silver'),
        ((47.6,-128.2,0),(70,-106,113),'stucco_white_dirty','roof_silver'), ((18,-97,0),(61.5,-51,86),'brick_tan','roof_silver'), ((-57,4.5,0),(-25,66,9),'limestone','roof_silver'), ((14.5,8.6,0),(46.5,28.6,66.5),'brick_tan','roof_silver'),
        ((13.4,-60,0),(18,-9,9),'metal_grey','wood_plank'), ((42,-13,0),(68,30,170),'glass_curtain','roof_tar'), ((69,-13,0),(100,30,170),'glass_curtain','roof_tar'), ((-120,105,0),(-35,140,40),'brick_brown','roof_silver'), ((-42,-110,0),(-18,-74.5,8),'metal_dark','roof_tar'),
        ((28.2,-118,100.5),(32.8,-106.3,105),'stucco_white_dirty','metal_galv_dirty')]
    for lo, hi, wall, top in L:
        b.box(lo, hi, wall, skip='Z'); b.quad((lo[0],lo[1],hi[2]), (hi[0],lo[1],hi[2]), (hi[0],hi[1],hi[2]), (lo[0],hi[1],hi[2]), top)
    for y in np.arange(-131, -21, 6.15):                        # tower glazing bays between fins
        for z in np.arange(4, 114, 3.75):
            for k in range(4): a = y+.35+k*1.37; b.quad((-49.98,a,z), (-49.98,a+1.3,z), (-49.98,a+1.3,z+2.6), (-49.98,a,z+2.6), 'glass_tower')
        b.box((-50,y-.3,0), (-49.2,y+.3,126.5), 'concrete_fin')
    for y in np.arange(-158, -54, 2.6):                          # punched windows, street wall
        for z in np.arange(3, 84, 3.3): b.quad((21.97 if y < -97.5 else 17.97,y+1.2,z), (21.97 if y < -97.5 else 17.97,y,z), (21.97 if y < -97.5 else 17.97,y,z+1.9), (21.97 if y < -97.5 else 17.97,y+1.2,z+1.9), 'glass_window')
    for p, z, m in [((-120,-260,140,230), 0, 'concrete_sidewalk'), ((-12,0,10,230), .02, 'asphalt'), ((-14.5,-260,10.5,0), .02, 'asphalt'), ((-120,-10.6,140,-.6), .03, 'asphalt'), ((-50,-74,-26,-13), .03, 'pavers_brick')]:
        b.quad((p[0],p[1],z), (p[2],p[1],z), (p[2],p[3],z), (p[0],p[3],z), m)
    for i in range(9): b.box((-11+i*2.4,-14.5,.03), (-10+i*2.4,-11.5,.036), 'paint_white_worn')
    for p in ((35.6,-117.5), (41.6,-114.5)): b.cyl((*p,116.5), (*p,121), 2, 'wood_tank', 40); b.cyl((*p,121), (*p,122.6), 2.15, 'wood_tank_roof', 40, r2=0)
    b.cyl((-72,-118,121), (-72,-118,129), 4, 'metal_galv', 64); b.cyl((-72,-118,129), (-72,-118,131), 4.2, 'metal_galv', 64, r2=.1); b.obj('look_city', c)
def build():
    c = collection('lookdev_test'); want = os.environ.get('LOOK', ''); s = float(os.environ.get('LOOKSIZE', 4))
    if want == 'city': return city(c)
    L = [n for n in want.split(',') if n] or NAMES; cols = int(os.environ.get('LOOKCOLS', max(1, round(len(L)**.5)))); b = MB('look'); d = s * 1.75; g = MB('lookg')
    for i, n in enumerate(L): station(b, n, (i % cols)*d, (i // cols)*d, s); print(f'[look] row {i//cols} col {i%cols}: {n}')
    g.box((-40-d, -40-d, -.2), (cols*d+60, len(L)//cols*d+90, 0), 'look_grey'); g.obj('look_floor', c); b.obj('look', c)
