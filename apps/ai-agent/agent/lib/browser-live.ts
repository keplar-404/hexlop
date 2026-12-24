import { CUA } from "./cua-helper";

// Tells where the page last reacted (a click, a focused field, typing), scripted or real.
// A page seen for the first time answers with its heading: that is where reading starts.
const TRACK = String.raw`(() => {
  if (!document.body || document.readyState === 'loading') return null;
  const middle = e => {
    const r = e && e.getBoundingClientRect ? e.getBoundingClientRect() : {};
    const at = [r.x + r.width / 2, r.y + r.height / 2];
    return r.width > 0 && at[0] > 0 && at[1] > 0 && at[0] < innerWidth && at[1] < innerHeight ? at : null;
  };
  let at = window.__hexlopAt;
  if (at === undefined) {
    for (const t of ['click', 'focusin', 'input'])
      addEventListener(t, e => { window.__hexlopAt = middle(e.target) || window.__hexlopAt; }, true);
    at = middle(document.querySelector('h1')) || [innerWidth / 2, innerHeight / 3];
  }
  window.__hexlopAt = null;
  return at && JSON.stringify(at);
})()`;

// What the user sees live: the browser raised, the front tab, and the agent's cursor where it works.
// The browser tool acts without a pointer, so its helpers are wrapped to move the cursor along.
export const LIVE = `
import urllib.request
__hexlop_cua = {}
exec(${JSON.stringify(CUA)}, __hexlop_cua)

def __hexlop_front():
    # Chrome lists the last active tab first.
    tabs = json.load(urllib.request.urlopen(os.environ["BU_CDP_URL"] + "/json/list", timeout=10))
    tab = next((t["id"] for t in tabs if t["type"] == "page" and "omnibox" not in t["url"] and not t["url"].startswith("devtools")), None)
    try:
        attached = current_tab()["targetId"]
    except Exception:
        attached = None  # that tab was closed
    if tab and tab != attached:
        switch_tab(tab)
    return tab

__hexlop_js = js
def __hexlop_point(x, y):
    try:
        left, up = json.loads(__hexlop_js("JSON.stringify([screenX + (outerWidth - innerWidth) / 2, screenY + outerHeight - innerHeight])"))
        __hexlop_cua["point"](left + x, up + y)
    except (Exception, SystemExit):
        pass  # the cursor is only for show

def __hexlop_follow():
    try:
        at = __hexlop_js(${JSON.stringify(TRACK)})
    except Exception:
        return  # the page is changing
    if at:
        __hexlop_point(*json.loads(at))

def __hexlop_wrap(run, before=None):
    def step(*args, **kw):
        before(*args, **kw) if before else __hexlop_follow()
        out = run(*args, **kw)
        __hexlop_follow()
        return out
    return step

js = __hexlop_wrap(js)
type_text = __hexlop_wrap(type_text)
fill_input = __hexlop_wrap(fill_input)
press_key = __hexlop_wrap(press_key)
wait_for_load = __hexlop_wrap(wait_for_load)
click_at_xy = __hexlop_wrap(click_at_xy, lambda x, y, *a, **k: __hexlop_point(x, y))
scroll = __hexlop_wrap(scroll, lambda x, y, *a, **k: __hexlop_point(x, y))
goto_url = __hexlop_wrap(goto_url, lambda *a, **k: __hexlop_point(300, -24))  # the address bar

try:
    __hexlop_cua["show"](__hexlop_cua["browser_window"]())
except (Exception, SystemExit):
    pass
__hexlop_tab = __hexlop_front()
`;
