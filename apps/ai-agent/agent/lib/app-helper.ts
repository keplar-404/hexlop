import { CUA } from "./cua-helper";

// Python behind the app tool: windows by title, items by number, and the browser's own window and tabs.
export const HELPER = `${CUA}${String.raw`
STATE = os.path.expanduser("~/.hexlop-app.json")

def load():
    try:
        return json.load(open(STATE))
    except Exception:
        return {}

def save(d):
    json.dump(d, open(STATE, "w"))

def pick(title=None):
    wins = windows()
    if title:
        t = title.lower()
        match = [w for w in wins if t in (w.get("title", "") + " " + w.get("app_name", "")).lower()]
        if not match:
            sys.exit("No window matches %r. Open windows: %s" % (title, "; ".join(w.get("app_name", "") + ": " + w.get("title", "") for w in wins) or "none"))
        wins = match
    else:
        wins = [w for w in wins if w.get("window_id") == load().get("window_id")] or wins
    return top(wins) or sys.exit("No app window is open. Use action open first.")

def read(title=None, w=None):
    w = w or pick(title)
    show(w)
    st = call("get_window_state", {"pid": w["pid"], "window_id": w["window_id"],
                                   "include_screenshot": False, "max_elements": 150})
    save({"pid": w["pid"], "window_id": w["window_id"], "snapshot": st.get("snapshot_id")})
    print("Window: %s - %s" % (w.get("app_name"), w.get("title")))
    if st.get("follow_up"):
        print("Note:", st["follow_up"])
    print(st.get("tree_markdown", "")[:6000])
    print("\n(Use a [number] above with click or type.)")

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

def opened(start, seconds):
    was = windows()
    before = {w["window_id"] for w in was}
    pid = start()
    new = []
    if any(w["pid"] == pid for w in was):
        seconds = 1  # it was open already, so there may be no new window to wait for
    for _ in range(seconds * 2):
        time.sleep(0.5)
        if any(w["window_id"] not in before for w in windows()):
            time.sleep(1)  # a splash screen gives way to the real window
            new = [w for w in windows() if w["window_id"] not in before]
            break
    return top(new) or top([w for w in windows() if w["pid"] == pid])

def launch(name):
    r = call("launch_app", {"name": name})
    if r.get("code") == "launch_handoff_timeout":  # already open: it passed the request to its own window
        w = top([w for w in windows() if name.split()[0].lower() in (w.get("app_name", "") + " " + w.get("title", "")).lower()])
        if w:
            return w["pid"]
    return r.get("pid") if r.get("running") else sys.exit(r.get("message") or "Could not open %s. Try the app's command name (e.g. libreoffice --calc, gimp, gedit, galculator)." % name)

def start_browser():
    # The command in agent-desktop.ts: the driver won't open a browser the browser harness can reach.
    port = os.environ["BU_CDP_URL"].rsplit(":", 1)[1]
    return subprocess.Popen(["google-chrome", "--remote-debugging-port=" + port, "--user-data-dir=" + os.path.expanduser("~/.chrome-agent"),
        "--password-store=basic", "--no-first-run", "--no-default-browser-check", "--start-maximized", "about:blank"],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True).pid

def open_browser():
    w = browser_window() or opened(start_browser, 20) or sys.exit("The browser did not open. Try again.")
    show(w)
    return w

def open_app(name):
    if any(b in name.lower() for b in ("chrome", "chromium", "browser", "firefox")):
        open_browser()
        print("The browser is open and in front. Use new_tab for another tab, and the browser tool inside pages.")
    else:
        read(w=opened(lambda: launch(name), 10))

def keys(w, *combo):
    call("hotkey" if len(combo) > 1 else "press_key", {"pid": w["pid"], "window_id": w["window_id"], "delivery_mode": "foreground",
         **({"keys": list(combo)} if len(combo) > 1 else {"key": combo[0]})})
    time.sleep(0.4)

def new_tab(url):
    w = open_browser()
    point(w["x"] + 300, w["y"] + 63)  # the address bar
    keys(w, "ctrl", "t")
    if url:
        call("type_text", {"pid": w["pid"], "window_id": w["window_id"], "text": url, "delivery_mode": "foreground"})
        keys(w, "delete")  # drops the address bar's own completion
        keys(w, "return")
        time.sleep(1.5)
    print("Opened a new tab in front. Use the browser tool to read it.")

def close_tab():
    w = browser_window() or sys.exit("The browser is not open.")
    show(w)
    point(w["x"] + 130, w["y"] + 20)  # the tabs
    keys(w, "ctrl", "w")
    print("Closed the front tab. In front now: %s" % (browser_window() or {}).get("title", "nothing, the browser closed"))

def close_app(title):
    w = pick(title)
    show(w)
    keys(w, "alt", "F4")
    time.sleep(0.8)
    if any(x["window_id"] == w["window_id"] for x in windows()):
        print("It is still open; it may be asking something:")
        read(w=top(windows()))
    else:
        print("Closed %s." % w.get("title"))
`}`;
