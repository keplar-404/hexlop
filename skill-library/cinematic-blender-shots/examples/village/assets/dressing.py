"""Lamps with real light, fences, parked cars under snow, people on the lanes, a snowman."""
from lib.core import *
from lib import valley as V
from assets import people as P, vehicles as VEH


def along(i, step, start=6):
    """points along lane i every `step` metres: position, direction, half width"""
    w, Q = V._L[i]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    for d in np.arange(start, s[-1]-2, step): p = np.array([np.interp(d, s, Q[:, k]) for k in (0, 1)]); q = np.array([np.interp(d+1, s, Q[:, k]) for k in (0, 1)]); t = (q-p)/np.linalg.norm(q-p); yield p, t, w


def free(x, y, d): return min(math.hypot(x-a, y-b) for a, b, *_ in V.plots()) > d


def lamp_mesh():
    b = MB('lamp'); b.cyl((0, 0, -.6), (0, 0, .5), .09, 'iron', 10); b.cyl((0, 0, .5), (0, 0, 4.1), .045, 'iron', 8); b.beam((0, 0, 3.95), (.75, 0, 4.15), .04, .04, 'iron'); b.tube([(0, 0, 3.4), (.35, 0, 3.75), (.62, 0, 4.1)], .015, 'iron', 6)
    b.cyl((.75, 0, 3.62), (.75, 0, 3.92), .10, 'lamp_glow', 10, .14); b.cyl((.75, 0, 3.92), (.75, 0, 4.12), .27, 'iron', 14, .05); b.cyl((.75, 0, 4.0), (.75, 0, 4.24), .26, 'snow_roof', 14, .04); return b.mesh('lamp')


def build():
    c = collection('dressing'); r = rng('dressing'); lm = lamp_mesh(); n = 0
    for i, step in enumerate((25, 33, 33, 33, 36, 36)):
        side = 1
        for p, t, w in along(i, step, 9 if i else 34):
            side = -side; a = np.array([-t[1], t[0]])*side; x, y = p + a*(w+.95)
            if y < -50 or y > 330 or not free(x, y, 7.6): continue
            m = T(x, y, V.H(x, y)) @ R(math.degrees(math.atan2(-a[1], -a[0]))); place(lm, m, c, f'lamp_{n}'); l = bpy.data.lights.new(f'lamp_{n}', 'POINT'); l.energy = r.uniform(650, 950); l.color = (1.0, .50, .18); l.shadow_soft_size = .12; o = bpy.data.objects.new(f'lamplight_{n}', l); c.objects.link(o); o.location = (m @ [.75, 0, 3.5, 1])[:3]; n += 1
    for k, (x, y) in enumerate(((10, 90), (30, 88), (12, 110))):
        m = T(x, y, V.H(x, y)) @ R(k*120); place(lm, m, c, f'sq_lamp_{k}'); l = bpy.data.lights.new(f'sq_{k}', 'POINT'); l.energy = 900; l.color = (1.0, .50, .18); l.shadow_soft_size = .12; o = bpy.data.objects.new(f'sq_light_{k}', l); c.objects.link(o); o.location = (m @ [.75, 0, 3.5, 1])[:3]
    f = MB('fences')                                                                                # split rails with snow on them, in runs, open at every path
    for i in range(len(V._L)):
        for side in (-1, 1):
            on = 0; runs = [[]]
            for p, t, w in along(i, 2.3, 3):
                a = np.array([-t[1], t[0]])*side; x, y = p + a*(w+2.3+r.normal(0, .05)); on = on-1 if on else (int(r.integers(5, 13)) if r.random() < .20 else 0)
                ok = on and -60 < y < 300 and free(x, y, 8.3) and V.lane_dist(x, y)[0] > 1.0 and math.hypot(x-V.CHURCH[0], y-V.CHURCH[1]) > 19
                if ok: runs[-1].append(np.array([x, y, V.H(x, y)]))
                elif runs[-1]: runs.append([])
            for run in runs:
                if len(run) < 3: continue                                                           # a post without rails is litter, not a fence
                for j, q in enumerate(run):
                    f.beam(q-[0, 0, .5], q+[r.normal(0, .03), r.normal(0, .03), 1.15+r.uniform(-.05, .08)], .13, .12, 'timber_grey', (0, 1, 0)); f.cbox((q[0], q[1], q[2]+1.22), (.17, .17, .13), 'snow_roof', .05)
                    if j:
                        for h in (.45, .92): e0, e1 = run[j-1]+[0, 0, h+r.normal(0, .02)], q+[0, 0, h+r.normal(0, .02)]; f.beam(e0, e1, .07, .10, 'timber_grey'); f.beam(e0+[0, 0, .09], e1+[0, 0, .09], .09, .08+.03*r.random(), 'snow_roof', (0, 0, 1), .025)
    f.obj('fences', c)
    cars = 0; kinds = ['hatch', 'suv', 'sedan', 'suv', 'pickup']; cols = [(.25, .02, .015), (.03, .04, .06), (.5, .5, .5), (.05, .09, .14), (.10, .11, .10)]
    for i, step in ((0, 17), (1, 19), (2, 19), (3, 21), (4, 23)):
        for p, t, w in along(i, step, 14):
            side = r.choice([-1, 1]); a = np.array([-t[1], t[0]])*side; x, y = p + a*(w-.15)
            if r.random() < .40 or cars > 13 or min(np.hypot(*(Q_[1]-[x, y]).T).min()-Q_[0] for j_, Q_ in enumerate(V._L) if j_ != i) < 7 or min(np.hypot(*(q_[1]-[x, y]).T).min() for q_ in V.PATHS) < 4 or y < -40 or y > 210 or not free(x, y, 9.2) or abs(V.lane_dist(x, y)[0]+.15) > .5: continue
            kd = kinds[cars % 5]; M = T(x, y, V.H(x, y)+.02) @ R(math.degrees(math.atan2(t[1], t[0])) + (180 if side > 0 else 0)); VEH.put(kd, c, M, cols[int(r.integers(0, 5))], 0, 0., .3); d = VEH.make(kd); b = MB(('carsnow', cars)); Lc, Wc = d.L*.93, d.W*.86; boxy = kd in ('van', 'suv'); top = {'hatch': 1.46, 'suv': 1.68, 'sedan': 1.44, 'pickup': 1.80, 'van': 2.30}[kd]; hood = {'van': 1.35, 'pickup': 1.18}.get(kd, .95 if not boxy else 1.08); tail = {'sedan': 1.05, 'pickup': 1.0}.get(kd, top*.86); deep = r.uniform(.16, .34)
            def fn(u, v, Lc=Lc, Wc=Wc, top=top, hood=hood, tail=tail, deep=deep, kd=kd):
                xx, yy = (u-.5)*Lc, (v-.5)*Wc; cab = V.ss(Lc*.30, Lc*.12, xx)*V.ss(-Lc*(.50 if kd not in ('sedan', 'pickup') else .30), -Lc*(.40 if kd not in ('sedan', 'pickup') else .16), xx); h = np.where(xx > 0, hood, tail)*(1-cab) + top*cab; rim = np.sqrt(np.clip(1-np.abs(2*v-1)**5, 0, 1)*np.clip(1-np.abs(2*u-1)**9, 0, 1)); return np.c_[xx, yy*(1-.16*cab), h + deep*rim*(1+.15*V.fb(xx+cars*7, yy, 1.1, 'cs', 2)) - .10*(1-rim)]
            b.grid((0, 0, 0), (1e-9, 0, 0), (0, 1e-9, 0), 60, 28, 'snow_roof', fn); b.obj(f'carsnow_{cars}', c, M); cars += 1
    spots = []                                                                                      # people: pairs and singles on the lanes and the square
    for i, n_ in ((0, 13), (1, 4), (2, 4), (3, 4)):
        L = [q for q in along(i, 3.1, 30 if i == 0 else 5) if -14 < q[0][1] < 190]
        for k in r.choice(len(L), min(n_, len(L)), replace=False):
            p, t, w = L[k]; s = r.choice([-1, 1]); yaw = math.degrees(math.atan2(-t[0]*s, t[1]*s)); q = p + np.array([-t[1], t[0]])*s*r.uniform(.5, w-.4); spots.append((*q, yaw))
            if r.random() < .4: spots.append((*(q + np.array([-t[1], t[0]])*.75), yaw+r.normal(0, 5)))
    for k in range(9): a, d = r.uniform(0, 360), r.uniform(3, 11); spots.append((V.SQUARE[0]-6+d*math.cos(a), V.SQUARE[1]-6+d*math.sin(a), a*57))
    N = len(spots); cast = [1, 4, 6, 9, 11, 12]                        # the six characters of the kit that are dressed for snow: long coats, puffers, a cap and stick, a child in a hoodie
    who = np.array([cast[int(q)] for q in r.integers(0, len(cast), N)]); pos = np.zeros((N, P.FR, 3)); rot = np.zeros((N, P.FR, 3))
    for k, (x, y, yw) in enumerate(spots): pos[k] = (x, y, V.height(np.array([x]), np.array([y]))[0]+.02); rot[k, :, 2] = yw
    pose = np.array([cast.index(w) for w in who])[:, None]*P.NW + np.broadcast_to(r.integers(0, P.NW, N)[:, None], (N, P.FR)); P.table_cloud('villagers', [P.person(w, 'walk', i) for w in cast for i in range(P.NW)], pos, rot, pose, c, None, P.wardrobe(who))
    t_ = MB('tracks'); T_ = 0                                                                       # footprints that cross the fields, left and right foot in turn
    while T_ < 34:
        x, y = r.uniform(-70, 100), r.uniform(-34, 210); a = r.uniform(0, 6.28); n_ = int(r.integers(30, 110)); turn = r.normal(0, .012)
        for k in range(n_):
            a += turn + r.normal(0, .035); x += .62*math.cos(a); y += .62*math.sin(a)
            if V.lane_dist(x, y)[0] < .9 or not free(x, y, 8.4) or math.hypot(x-V.CHURCH[0], y-V.CHURCH[1]) < 15: break
            sd = .13 if k % 2 else -.13; px, py = x-sd*math.sin(a), y+sd*math.cos(a); e = .6; z = float(V.height(np.array([px]), np.array([py]))[0]); gx, gy = V.H(px+e, py)-V.H(px-e, py), V.H(px, py+e)-V.H(px, py-e); u = np.array([math.cos(a), math.sin(a), (gx*math.cos(a)+gy*math.sin(a))/(2*e)])*.19; w = np.array([-math.sin(a), math.cos(a), (-gx*math.sin(a)+gy*math.cos(a))/(2*e)])*.085; o = np.array([px, py, z+.035]); t_.add([o-u-w*.7, o-u*.2-w*.8, o+u-w, o+u*1.15, o+u+w, o-u*.2+w*.8, o-u+w*.7], np.arange(7)[None], 'print')
        T_ += 1
    t_.obj('tracks', c)
    s = MB('snowman'); x, y = 14.5, -1.5; z = V.H(x, y)
    for h, R_ in ((.5, .62), (1.35, .45), (2.0, .30)):
        for j in range(9): a0, a1 = -np.pi/2+j*np.pi/9, -np.pi/2+(j+1)*np.pi/9; s.cyl((x, y, z+h+R_*math.sin(a0)), (x, y, z+h+R_*math.sin(a1)), max(R_*math.cos(a0), .002), 'snow_roof', 18, max(R_*math.cos(a1), .002), False, .5)
    s.cyl((x, y, z+2.22), (x, y, z+2.27), .34, 'iron', 14); s.cyl((x, y, z+2.27), (x, y, z+2.60), .21, 'iron', 14); s.cyl((x-.05, y-.28, z+2.0), (x-.12, y-.62, z+1.98), .045, 'carrot', 7, .0); s.ring((x, y, z+1.68), .30, .18, .12, 'shutter_red', 16); s.beam((x-.4, y, z+1.5), (x-1.05, y-.1, z+1.95), .03, .03, 'bark'); s.beam((x+.4, y, z+1.5), (x+1.0, y-.15, z+1.8), .03, .03, 'bark'); s.obj('snowman', c)
    print('[scene] LAMPS', n+3, 'CARS', cars, 'PEOPLE', N)
