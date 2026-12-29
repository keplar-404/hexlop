"""Writes steam.json from the real chimney tops, every time the scene is built. About every second chimney smokes. It adds nothing to the scene itself.
To place the smoke by hand, take "smoke_spots" out of the modules in shot.json and edit steam.json."""
import json
from lib.core import *
from assets import houses as Q


def build():
    r = rng('smoke'); k = json.load(open(ROOT+'/shot.json'))['camera_keys'][0]['loc']; out = []
    for x, y, z in Q.chimney_tops():
        d = math.hypot(x-k[0], y-k[1])
        if y < -60 or d > 330 or r.random() > (.62 if d < 200 else .45): continue
        out.append(dict(at=[round(x, 2), round(y, 2), round(z, 2)], turn=float(round(18+r.normal(0, 9), 1)), scale=float(round(r.uniform(.8, 1.2), 2)), density=float(round(r.uniform(.6, 1.5), 2)), tall=float(round(r.uniform(17, 30), 1)), lift=float(round(r.uniform(7, 16), 1))))
    with open(ROOT+'/steam.json', 'w') as f: f.write('[\n' + ',\n'.join(json.dumps(p) for p in out) + '\n]\n')
    print('[scene] CHIMNEYS THAT SMOKE', len(out))
