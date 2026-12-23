export const HELPER = `import json, os, subprocess, sys, time
SESSION = os.environ["HEXLOP_SESSION"]
STATE = os.path.expanduser("~/.hexlop-app.json")
SKIP = {"Xfdesktop", "Xfce4-panel", "Wrapper-2.0"}

def call(tool, args):
    r = subprocess.run(["cua-driver", "call", tool], input=json.dumps({"session": SESSION, **args}),
                       capture_output=True, text=True, timeout=90)
    try:
        return json.loads(r.stdout)
    except Exception:
        sys.exit((r.stdout or r.stderr).strip()[-1500:] or tool + " failed")

def load():
    try:
        return json.load(open(STATE))
    except Exception:
        return {}

def save(d):
    json.dump(d, open(STATE, "w"))

def pick(title=None, pid=None):
    wins = [w for w in call("list_windows", {}).get("windows", [])
            if w.get("is_on_screen") and w.get("app_name") not in SKIP]
    if pid:
        wins = [w for w in wins if w["pid"] == pid] or wins
    if title:
        t = title.lower()
        match = [w for w in wins if t in (w.get("title", "") + " " + w.get("app_name", "")).lower()]
        if not match:
            sys.exit("No window matches %r. Open windows: %s" % (title, "; ".join(w.get("app_name", "") + ": " + w.get("title", "") for w in wins) or "none"))
        wins = match
    else:
        st = load()
        same = [w for w in wins if w.get("window_id") == st.get("window_id")]
        wins = same or wins
    if not wins:
        sys.exit("No app window is open. Use action open first.")
    return max(wins, key=lambda w: w.get("z_index", 0))

def read(title=None, pid=None):
    w = pick(title, pid)
    st = call("get_window_state", {"pid": w["pid"], "window_id": w["window_id"],
                                   "include_screenshot": False, "max_elements": 150})
    save({"pid": w["pid"], "window_id": w["window_id"], "snapshot": st.get("snapshot_id")})
    print("Window: %s - %s" % (w.get("app_name"), w.get("title")))
    if st.get("follow_up"):
        print("Note:", st["follow_up"])
    print(st.get("tree_markdown", "")[:6000])
    print("\\n(Use a [number] above with click or type.)")

def act(tool, n, extra):
    st = load()
    if not st.get("snapshot"):
        sys.exit("Read the window first.")
    r = call(tool, {"pid": st["pid"], "window_id": st["window_id"],
                    "element_token": "%s:%d" % (st["snapshot"], n), **extra})
    ok = r.get("ok", True) is not False and r.get("effect") not in ("refused",)
    print("%s [%d]: %s" % (tool, n, r.get("effect") or ("ok" if ok else r.get("message") or r.get("code") or "failed")))
    if r.get("hint"):
        print("Hint:", r["hint"])
    return ok
`;
