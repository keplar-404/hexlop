import type { Sandbox } from "e2b";

export type AgentUse = {
	name: string;
	state: "working" | "idle" | "waiting";
	cpu: number;
	mb: number;
};

// Two looks at /proc half a second apart. CPU is a share of the whole machine; memory is PSS, so
// pages Chrome's processes share are counted once. Working: one of its commands runs, or its desktop is
// being started for one (hexlop-agent NAME).
const PROBE = `python3 - <<'PY'
import os, json, time, pwd, re, collections
def look():
    d = {}
    for p in filter(str.isdigit, os.listdir('/proc')):
        try:
            f = open(f'/proc/{p}/stat').read().rsplit(')', 1)[1].split()
            d[p] = (os.stat(f'/proc/{p}').st_uid, int(f[11]) + int(f[12]))
        except OSError: pass
    return d
a = look(); t = time.time(); time.sleep(0.5); b = look(); dt = time.time() - t
cpu = collections.Counter(); mem = collections.Counter(); busy = set(); starting = set()
for p, (uid, ticks) in b.items():
    cpu[uid] += max(0, ticks - a[p][1]) if p in a else 0
    try:
        mem[uid] += int(re.search(r'^Pss:\\s+(\\d+)', open(f'/proc/{p}/smaps_rollup').read(), re.M)[1])
        cmd = open(f'/proc/{p}/cmdline').read()
        if cmd.startswith('bash\\0/tmp/hexlop-'): busy.add(uid)
        up = re.search(r'/hexlop-agent\\0(a[0-9a-f]{10})\\0$', cmd)
        if up: starting.add(up[1])
    except (OSError, TypeError): pass
s = '/var/lib/hexlop'; files = os.listdir(s) if os.path.isdir(s) else []
now = time.time(); out = []
for u in pwd.getpwall():
    n = u.pw_name
    if n != 'user' and n not in files: continue
    state = 'working' if u.pw_uid in busy or n in starting else 'idle'
    out.append(dict(name=n, state=state, cpu=round(100 * cpu[u.pw_uid] / os.sysconf('SC_CLK_TCK') / dt / os.cpu_count(), 1), mb=mem[u.pw_uid] // 1024))
for f in files:
    if f.startswith('.wait-') and now - os.stat(f'{s}/{f}').st_mtime < 20: out.append(dict(name=f[6:], state='waiting', cpu=0, mb=0))
print(json.dumps(out))
PY`;

export const probe = async (sbx: Sandbox) => {
	const r = await sbx.commands.run(PROBE, { user: "root", timeoutMs: 8_000 });
	return JSON.parse(r.stdout) as AgentUse[];
};
