"""Grey boxes: checks camera, sun and fog before any detail exists."""
from lib.core import *
def build():
    c = collection('greybox'); b = MB('grey'); g = 'grey_test'
    b.box((-260, -60, -4), (0, 700, 0), g); b.box((0, -60, -4.2), (900, 1500, -3), g)
    b.box((-104, 44, 0), (-62, 100, 11), g); b.box((-90, 52, 11), (-76, 92, 14), g)
    for x in (-52, -76, -100, -124):
        r = rng(x)
        for y in np.arange(112, 330, 13): b.box((x, y, 0), (x+15.5, y+12.2, 2.6*r.integers(2, 6)), g)
    b.box((3.5, 66, -3), (33.5, 290, 9), g); b.box((5, 100, 9), (32, 250, 19), g); b.box((6, 256, 9), (31, 274, 34), g)
    for y in (128, 222):
        for x in (-3.5, -28):
            for s in (-9, 9): b.box((x-.8, y+s-.8, 0), (x+.8, y+s+.8, 38), g)
            b.box((x-.8, y-9, 14), (x+.8, y+9, 16), g)
        b.box((-48, y-3, 36), (52, y+3, 39), g); b.box((-5, y-1, 39), (-2, y+1, 58), g)
    b.obj('greybox', c)
