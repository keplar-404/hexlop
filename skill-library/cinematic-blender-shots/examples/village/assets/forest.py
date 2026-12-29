"""Snow-laden spruces: six designs built branch by branch, thousands of copies on the slopes; light designs far away; a few bare trees between the houses."""
import json
from functools import lru_cache
from lib.core import *
from lib import valley as V


def frond(b, m, l, r, snow, fine):
    """one drooping branch: needles hang to both sides, snow lies on top"""
    n = 9 if fine else 3; t = np.linspace(0, 1, n+1); dz = -(.16+.22*t)*t*l; side = []; k = r.random(); V0 = []; F0 = []
    P = np.c_[0*t, t*l, dz]; w = l*.30*np.sin(np.clip(t*1.05+.10, 0, 1)*np.pi)**.8 + .03
    for i in range(n):
        for s in (-1, 1):
            a = P[i]; e = P[i+1]; out = np.array([s*w[i]*r.uniform(.8, 1.3), l*(.20 if fine else .17), -.30*w[i]-.04]); o = len(V0); V0 += [a, e, e+out*(.28 if fine else .75), a+out*1.12]; F0.append([o, o+1, o+2, o+3])
            if fine: o = len(V0); h = np.array([s*w[i]*.45, l*.05, -.34*w[i]-.10]); V0 += [a, e, e+h, a+h*1.1]; F0.append([o, o+1, o+2, o+3])
    b.add(np.array(V0) @ m[:3, :3].T + m[:3, 3], F0, 'spruce', None, k)
    if snow > 0:
        q = np.linspace(.04, .95, 6 if fine else 3); c = np.array([0, 1, .7, -.7, -1.]) if fine else np.array([1, 0, -1.]); R_ = []
        for u in q:
            ww = np.interp(u, t, w)*snow*r.uniform(.7, 1.05); zz = np.interp(u, t, dz); hgt = l*.07*snow*(1.15-u)+.03
            R_ += ([[s*ww, u*l, zz + h*hgt - abs(s)*ww*.25] for s, h in ((-1, .05), (-.55, 1), (0, 1.35), (.55, 1), (1, .05))] if fine else [[-ww, u*l, zz-.2*ww], [0, u*l, zz+hgt*1.3], [ww, u*l, zz-.2*ww]])
        c = 5 if fine else 3; nr = len(q); kk = (np.arange(nr-1)[:, None]*c + np.arange(c-1)).ravel(); b.add(np.array(R_) @ m[:3, :3].T + m[:3, 3], np.stack([kk, kk+1, kk+c+1, kk+c], 1), 'snow_roof', None, k, True)


@lru_cache(maxsize=None)
def spruce(i, fine=True):
    r = rng(('spruce', i, fine)); h = r.uniform(13, 23); R0 = h*r.uniform(.17, .23); b = MB(('sp', i, fine)); b.cyl((0, 0, -1), (0, 0, h*.96), .016*h, 'bark', 7, .02); z = h*.07; load = r.uniform(.75, 1.15); dz = .40 if fine else 1.0
    while z < h*.985:
        u = (z/h-.07)/.93; l = R0*(1-u)**.85*r.uniform(.9, 1.08)+.12; n = (max(int(5 + 6*(1-u)), 4) if fine else 6); a0 = r.uniform(0, 360)
        for k in range(n):
            if r.random() < .07: continue
            m = T(0, 0, z+r.uniform(-.2, .2)) @ R(a0+k*360/n+r.normal(0, 9)) @ R(r.normal(22*u-4, 6), 'x'); frond(b, m, l*r.uniform(.72, 1.15), r, load*r.uniform(.5, 1.1) if r.random() < .92 else 0, fine)
        z += dz*(1-.45*u)
    b.cyl((0, 0, h*.94), (0, 0, h*1.02), .05, 'snow_roof', 5, .0); return b.mesh(f'spruce_{i}_{fine}')


@lru_cache(maxsize=None)
def bare(i):
    """a leafless tree from the kit's branching, with snow lying along the limbs"""
    from assets.trees import _skeleton
    limbs, _ = _skeleton(f'bare{i}', (6.5, 8.5, 10.)[i], (2.6, 3.4, 4.2)[i], (1.7, 2.0, 2.3)[i]); b = MB(('bare', i))
    for P, r0, r1 in limbs:
        for k in range(len(P)-1):
            f = k/(len(P)-1); q = r0+(r1-r0)*f; b.cyl(P[k], P[k+1], q, 'bark', 6 if r0 > .04 else 3, r0+(r1-r0)*(k+1)/(len(P)-1), False); d = P[k+1]-P[k]
            if abs(d[2]) < .85*np.linalg.norm(d) and r0 > .008: b.beam(P[k]+[0, 0, q*.8], P[k+1]+[0, 0, q*.8], max(q*1.5, .022), max(q*1.2, .03), 'snow_roof')
    return b.mesh(f'bare_{i}')


def in_view(x, y, m=1.08):
    J = json.load(open(ROOT+'/shot.json')); k = J['camera_keys'][0]; d = np.array(k['look'][:2], float)-k['loc'][:2]; d /= np.linalg.norm(d); X, Y = x-k['loc'][0], y-k['loc'][1]; f = X*d[0]+Y*d[1]; s = X*d[1]-Y*d[0]; return (f > 4) & (np.abs(s) < f*18/J['lens']*m + 14)


def build():
    c = collection('forest'); r = rng('forest'); near, farr = [], []
    for step, y0, y1, w in ((4.6, -70, 420, 420), (6.5, 420, 1010, 620), (8.5, 1010, 1900, 1300), (8.5, 420, 1010, 1300)):
        gx, gy = np.meshgrid(np.arange(-w, w, step), np.arange(y0, y1, step)); x = gx.ravel()+r.uniform(-.48, .48, gx.size)*step; y = gy.ravel()+r.uniform(-.48, .48, gx.size)*step
        k = (in_view(x, y) & ((np.abs(x) > 620) | (step != 8.5) | (y0 > 1000))) & (r.random(x.size) < V.wood(x, y)*.93); x, y = x[k], y[k]; k = V.lane_dist(x, y) > 3; x, y = x[k], y[k]; P = np.array([(a, b) for a, b, *_ in V.plots()]); d = np.sqrt((x[:, None]-P[None, :, 0])**2 + (y[:, None]-P[None, :, 1])**2).min(1); k = d > 10.5; x, y = x[k], y[k]; z = V.height(x, y, False)
        for a, b_, q in zip(x, y, z): (near if math.hypot(a, b_+70) < 330 else farr).append(T(a, b_, q-(.3 if b_ < 1000 and abs(a) < 620 else 1.8)) @ R(r.uniform(0, 360)) @ S(*(lambda s: (s*r.uniform(.9, 1.12), s*r.uniform(.9, 1.12), s))(r.uniform(.55, 1.15)*(1 if r.random() > .12 else .55))))
    P = np.array([(a, b) for a, b, *_ in V.plots()]); gard, bares = [], []                       # garden trees
    while len(gard) < 46 or len(bares) < 60:
        a, b_ = r.uniform(-95, 110), r.uniform(-30, 260); d = np.hypot(P[:, 0]-a, P[:, 1]-b_).min()
        if d < 10.2 or d > 20 or V.lane_dist(a, b_)[0] < 2.2 or math.hypot(a-V.CHURCH[0], b_-V.CHURCH[1]) < 21 or (b_ < -8 and abs(a) < 16): continue
        m = T(a, b_, V.H(a, b_)-.15) @ R(r.uniform(0, 360))
        if r.random() < .4 and len(gard) < 46: gard.append(m @ S(r.uniform(.32, .75)))
        elif len(bares) < 60: bares.append(m @ S(r.uniform(.75, 1.1)))
        elif len(gard) < 46: gard.append(m @ S(r.uniform(.32, .7)))
    instances('spruce_near', [spruce(i) for i in range(6)], np.array(near+gard), c); instances('spruce_far', [spruce(i, False) for i in range(5)], np.array(farr), c); instances('bare_trees', [bare(i) for i in range(3)], np.array(bares), c); print('[scene] TREES', len(near)+len(farr), 'GARDEN', len(gard), 'BARE', len(bares))
