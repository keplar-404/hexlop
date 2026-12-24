import { LIVE } from "./browser-live";
import { desktopStep, type onComputer } from "./computer";

type Ctx = Parameters<typeof onComputer>[0] & { abortSignal: AbortSignal };

// Tabs and windows belong to the CUA harness: this one only works in the tab that is in front.
const CLOSED = `curl -sf -o /dev/null "$BU_CDP_URL/json/version" || { echo "The browser is closed. Open it first: app, action open, name browser." >&2; exit 1; }
`;

const WRAP = (script: string) => `import json, os, time, fcntl
__hexlop_jar_path = "/home/shared/.hexlop/cookies.json"
__hexlop_fields = ("name", "value", "domain", "path", "secure", "httpOnly", "sameSite", "expires", "priority", "sourceScheme")

def __hexlop_jar(update=None):
    folder = os.path.dirname(__hexlop_jar_path)
    if not os.path.isdir(folder):  # the image makes it; this is a fallback
        os.makedirs(folder, exist_ok=True)
        os.chmod(folder, 0o2770)
    with open(__hexlop_jar_path + ".lock", "a+") as lock:
        try:
            os.chmod(lock.name, 0o660)  # every agent takes this lock
        except PermissionError:
            pass  # made by another agent, already shared
        fcntl.flock(lock, fcntl.LOCK_EX)
        try:
            with open(__hexlop_jar_path) as f:
                jar = json.load(f)
        except Exception:
            jar = {}
        if update is not None:
            now = time.time()
            for c in update:
                jar[c["name"] + "|" + c["domain"] + "|" + c["path"]] = c
            jar = {k: c for k, c in jar.items() if c.get("expires", -1) <= 0 or c["expires"] > now}
            tmp = __hexlop_jar_path + "." + str(os.getpid())
            with open(tmp, "w") as f:
                json.dump(jar, f)
            os.chmod(tmp, 0o660)
            os.replace(tmp, __hexlop_jar_path)
        return jar

def __hexlop_param(c):
    p = {k: c[k] for k in __hexlop_fields if k in c}
    if p.get("expires", -1) <= 0:
        p.pop("expires", None)  # a session cookie
    return p

try:
    __hexlop_cookies = [__hexlop_param(c) for c in __hexlop_jar().values()]
    if __hexlop_cookies:
        try:
            cdp("Storage.setCookies", cookies=__hexlop_cookies)
        except Exception:
            for c in __hexlop_cookies:  # one bad cookie must not drop the rest
                try:
                    cdp("Storage.setCookies", cookies=[c])
                except Exception:
                    pass
except Exception as e:
    print("(shared logins not loaded: %s)" % e)

${LIVE}
__hexlop_script = ${JSON.stringify(script)}
try:
    exec(__hexlop_script, globals())
finally:
    try:
        __hexlop_jar(cdp("Storage.getCookies")["cookies"])
    except Exception:
        pass
    try:
        if current_tab()["targetId"] != __hexlop_tab:
            activate_tab(current_tab())
    except Exception:
        pass
`;

export async function runBrowser(ctx: Ctx, script: string) {
	// "default": a named daemon opens a blank tab of its own; this one takes the page that is there.
	const r = await desktopStep(ctx, "env BU_NAME=default browser-use", {
		before: CLOSED,
		stdin: WRAP(script),
		timeoutMs: 180_000,
		signal: ctx.abortSignal,
	});
	// The agent repeats names it reads; the user only knows it as the browser harness.
	return {
		...r,
		stderr: r.stderr.replace(/browser[-_]use/gi, "browser harness"),
	};
}
