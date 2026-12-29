"""Off-camera massing that shapes the sun. One tall slab to the west puts the left tower's roof in shade (its near parapet, tank top and mast stay lit, as in the plate).
Ray check: toward the sun a point moves (-.537,+.843) per metre and climbs .51; rays from the avenue, plaza, R1 and R2 cross x=-150 either north of y=128 or above z=235."""
from lib.core import *
def build():
    c = collection('casters'); b = MB('cast'); r = rng('cast')
    b.box((-172, -45, 0), (-150, 128, 211), 'brick_grey'); b.box((-168, -20, 211), (-155, 30, 219), 'brick_grey'); b.box((-166, 70, 211), (-157, 95, 216), 'brick_grey')
    for y in np.arange(-42, 126, 4.2):
        for z in np.arange(6, 206, 3.9): b.quad((-149.9, y, z), (-149.9, y+2.1, z), (-149.9, y+2.1, z+2.2), (-149.9, y, z+2.2), 'glass_curtain')
    b.obj('caster_west', c)
