// Python shared by every desktop step: calls the CUA driver and keeps the work visible.
// The driver opens apps behind the current window and clicks without moving a pointer, so a
// person watching live sees nothing unless the window is raised and the agent's cursor shown.
export const CUA = `import json, os, subprocess, sys, time
SESSION = os.environ["HEXLOP_SESSION"]
SKIP = {"Xfdesktop", "Xfce4-panel", "Wrapper-2.0"}

def call(tool, args):
    r = subprocess.run(["cua-driver", "call", tool], input=json.dumps({"session": SESSION, **args}),
                       capture_output=True, text=True, timeout=90)
    try:
        return json.loads(r.stdout)
    except Exception:
        sys.exit((r.stdout or r.stderr).strip()[-1500:] or tool + " failed")

def windows():
    return [w for w in call("list_windows", {}).get("windows", [])
            if w.get("is_on_screen") and w.get("app_name") not in SKIP]

def top(wins):
    return max(wins, key=lambda w: w.get("z_index", 0), default=None)

def lift():
    # The cursor is drawn in a window of its own, and any window that comes to the front covers it.
    subprocess.run(["xdotool", "search", "--name", "^Cua.AgentCursorOverlay", "windowraise", "%@"], capture_output=True)

def show(w):
    if w["window_id"] != top(windows())["window_id"]:
        call("bring_to_front", {"pid": w["pid"], "window_id": w["window_id"]})
        time.sleep(0.3)
    lift()
    call("set_config", {"cursor.badges": "off"})  # the badge names our internal session
    call("set_agent_cursor_motion", {"idle_hide_ms": 0, "glide_duration_ms": 450})
    at, b = call("get_agent_cursor_state", {}).get("position"), w["bounds"]
    if not at or not (0 <= at["x"] - b["x"] <= b["width"] and 0 <= at["y"] - b["y"] <= b["height"]):
        point(max(b["x"], 0) + b["width"] / 2, max(b["y"], 0) + b["height"] / 2)

def browser_window():
    return top([w for w in windows() if "chrome" in w.get("app_name", "").lower()])

def point(x, y):
    lift()
    call("move_cursor", {"x": x, "y": y})  # returns when the glide has landed
`;
