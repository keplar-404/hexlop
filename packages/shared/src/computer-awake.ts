import { powerOf, sandboxOf } from "./computer-state";
import { IDLE_MS, prepayComputer } from "./credit-holds";
import type { Db } from "./db";

// Milliseconds since the mouse or keys were last used on any of its screens.
const IDLE = `python3 - <<'PY'
import ctypes as c, os
x = c.CDLL('libX11.so.6'); s = c.CDLL('libXss.so.1')
class Info(c.Structure): _fields_ = [('w', c.c_ulong), ('state', c.c_int), ('kind', c.c_int), ('since', c.c_ulong), ('idle', c.c_ulong), ('mask', c.c_ulong)]
x.XOpenDisplay.restype = c.c_void_p
x.XDefaultRootWindow.argtypes = [c.c_void_p]; x.XDefaultRootWindow.restype = c.c_ulong
s.XScreenSaverAllocInfo.restype = c.POINTER(Info)
s.XScreenSaverQueryInfo.argtypes = [c.c_void_p, c.c_ulong, c.POINTER(Info)]
i = s.XScreenSaverAllocInfo(); idle = [10 ** 9]
for f in os.listdir('/tmp/.X11-unix'):
    d = x.XOpenDisplay((':' + f[1:]).encode())
    if d and s.XScreenSaverQueryInfo(d, x.XDefaultRootWindow(d), i): idle.append(i.contents.idle)
print(min(idle))
PY`;

// Asked each minute while the user drives the computer: only real use since then pays for and resets
// its idle timer. Never wakes it.
export async function keepIfUsed(db: Db, userId: string) {
	const id = await sandboxOf(db, userId);
	if (!id || (await powerOf(id, userId)) !== "running") return false;
	const { Sandbox } = await import("e2b");
	// A short timeout can't shorten a running computer's, and doesn't extend it.
	const sbx = await Sandbox.connect(id, { timeoutMs: 1_000 });
	const r = await sbx.commands.run(IDLE, { user: "root", timeoutMs: 8_000 });
	if (!(Number(r.stdout) < 70_000)) return false;
	await prepayComputer(db, userId, IDLE_MS);
	await sbx.setTimeout(IDLE_MS);
	return true;
}
