"""Thin high cloud that still has the sun on it: one card far behind the peaks, transparent except for wind-drawn streaks."""
from lib.core import *


def build():
    c = collection('sky_veil'); b = MB('veil'); n = 24; a = np.radians(np.linspace(40, 140, n+1)); D = 9500.
    for i in range(n): p, q = [(D*math.cos(t), D*math.sin(t)) for t in (a[i+1], a[i])]; b.quad((*p, 300), (*q, 300), (*q, 6500), (*p, 6500), 'veil', np.array([[[(n-i-1)/n*16.6, 0], [(n-i)/n*16.6, 0], [(n-i)/n*16.6, 6.2], [(n-i-1)/n*16.6, 6.2]]]))
    o = b.obj('veil', c); o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False
