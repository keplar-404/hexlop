"""Valley floor with carved lanes, the side slopes, the far range, and the ridge behind the camera that puts the village in shade."""
import json
from lib.core import *
from lib import valley as V


def patch(c, name, x0, x1, y0, y1, cell, mt, hole=None, sink=0, lanes=False):
    nu, nv = int((x1-x0)/cell), int((y1-y0)/cell); b = MB(name)
    def Z(x, y):
        z = V.height(x, y, lanes) + (mounds(x, y) if lanes else 0)
        if hole: a, b_, c_, d = hole; z = z - sink*((x > a) & (x < b_) & (y > c_) & (y < d))
        return z
    b.grid((x0, y0, 0), (x1-x0, 0, 0), (0, y1-y0, 0), nu, nv, mt, lambda u, v: np.c_[0*u, 0*u, Z(x0+u*(x1-x0), y0+v*(y1-y0))]); o = b.obj(name, c)
    co = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    o.data.attributes.new('wood', 'FLOAT', 'POINT').data.foreach_set('value', V.wood(co[:, 0], co[:, 1]).astype(np.float32))
    if lanes: o.data.attributes.new('lane', 'FLOAT', 'POINT').data.foreach_set('value', lane_value(co).astype(np.float32))
    else: o.data.attributes.new('lane', 'FLOAT', 'POINT').data.foreach_set('value', np.full(len(co), 50., np.float32))
    return o


def lane_value(co):
    keep = V.PATHS[:]; d = np.minimum(V.lane_dist(co[:, 0], co[:, 1]), 50); V.PATHS.clear(); d0 = np.minimum(V.lane_dist(co[:, 0], co[:, 1]), 50); V.PATHS.extend(keep); d = np.minimum(d0, np.maximum(d, .12))      # door paths stay pale: trodden, not gritted
    sq = np.hypot(co[:, 0]-V.SQUARE[0], co[:, 1]-V.SQUARE[1]) < V.SQUARE[2]+.6; return np.where(sq, np.maximum(d, -.6), d)      # no wheel tracks round the square


def mounds(x, y):
    """snow that slid off the roofs lies in long heaps under the eaves"""
    from assets import houses as Q
    out = np.zeros_like(x)
    for k, (px, py, pz, yaw, d) in enumerate(V.plots()):
        I = np.flatnonzero((np.abs(x-px) < 13) & (np.abs(y-py) < 13))
        if not len(I): continue
        L, W, ov = Q.design(d)[2]; a = math.radians(yaw); u = (x[I]-px)*math.cos(a)+(y[I]-py)*math.sin(a); v = -(x[I]-px)*math.sin(a)+(y[I]-py)*math.cos(a)
        e = np.exp(-((np.abs(v)-W/2-ov-.15)/.75)**2)*(1-V.ss(L/2-.5, L/2+1.6, np.abs(u))); out[I] = np.maximum(out[I], (.45 if d in (12, 13) else 1)*e*(.55 + .45*V.fb(u+k*9, v, 2.6, 'heap', 3)))
    return np.clip(out, 0, 1.2)*V.ss(.1, 1.2, V.lane_dist(x, y))


def paths():
    from assets import houses as Q
    if V.PATHS: return
    L = np.vstack([P for _, P in V._L])
    for k, (px, py, pz, yaw, d) in enumerate(V.plots()):
        a = (T(px, py, 0) @ R(yaw) @ [*Q.design(d)[3][:2], 0, 1])[:2]; q = L[np.argmin(((L-a)**2).sum(1))]; n = max(int(np.hypot(*(q-a))), 2)
        if n > 34: continue
        t = np.linspace(0, 1, n*2)[:, None]; s = np.array([-(q-a)[1], (q-a)[0]])*.10*np.sin(t*np.pi)*(1 if k % 2 else -1); V.PATHS.append((.45, a + (q-a)*t + s))


def build():
    c = collection('terrain'); V.plots(); paths()
    patch(c, 'near', -125, 125, -70, 240, .42, 'snow_ground', lanes=True)
    patch(c, 'mid', -620, 620, -240, 1000, 2.4, 'snow_ground', (-120, 120, -65, 235), 1.6)
    patch(c, 'far', -4200, 4200, -240, 6400, 11., 'alp', (-590, 590, -240, 970), 25)
    ridge_behind(c)


def ridge_behind(c):
    """a long mountain toward the sun, behind the camera and never in the picture: everything below its shadow line is dusk. Two numbers in shot.json: ridge_far (metres away) and ridge_height (0 = no ridge)"""
    J = json.load(open(ROOT+'/shot.json')); a = math.radians(J['sun']['shadow_direction']); d = np.array([math.cos(a), math.sin(a)]); n = np.array([-d[1], d[0]]); top = J.get('ridge_height', 330)
    if not top: return
    b = MB('caster'); C = np.array([0, 100.]) - d*J.get('ridge_far', 1500); t = np.linspace(-4500, 4500, 60); h = top + 70*V.fb(t, 0*t, 900, 'caster', 4)
    for k in range(59): p, q = C + n*t[k], C + n*t[k+1]; b.add([[*p, -50], [*q, -50], [*q, h[k+1]], [*p, h[k]]], [0, 1, 2, 3], 'alp', None, .5)
    b.obj('ridge_behind', c)
