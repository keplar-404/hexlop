"""Grey houses on the real plots, to judge camera, sun, sky and fog before any detail."""
from lib.core import *
from lib import valley as V


def build():
    c = collection('greybox'); b = MB('grey')
    for x, y, z, yaw, d in V.plots():
        m = T(x, y, z) @ R(yaw); b.box((-6.5, -4.5, -3), (6.5, 4.5, 6), 'plaster', 0, m)
        for s in (-1, 1): b.add([(m @ [a, s*p, q, 1])[:3] for a, p, q in ((-7.4, 5.6, 5.2), (7.4, 5.6, 5.2), (7.4, 0, 10.6), (-7.4, 0, 10.6))], [0, 1, 2, 3] if s < 0 else [3, 2, 1, 0], 'snow_roof')
        b.quad(*[(m @ [a, -4.56, q, 1])[:3] for a, q in ((-2, 3.6), (2, 3.6), (2, 4.8), (-2, 4.8))], 'win', 'unit'); b.quad(*[(m @ [6.56, a, q, 1])[:3] for a, q in ((-1.6, 3.6), (1.6, 3.6), (1.6, 4.8), (-1.6, 4.8))], 'win', 'unit')
    x, y, L, yaw = V.CHURCH; z = V.H(x, y); m = T(x, y, z) @ R(yaw); b.box((-10, -5, -3), (10, 5, 9), 'plaster', 0, m); b.box((-15, -2.6, -3), (-10, 2.6, 20), 'plaster', 0, m); b.cyl((m @ [-12.5, 0, 20, 1])[:3], (m @ [-12.5, 0, 36, 1])[:3], 3.4, 'copper', 4, 0)
    b.obj('grey', c)
