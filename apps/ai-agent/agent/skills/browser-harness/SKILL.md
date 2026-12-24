---
name: browser-harness
description: "Work inside web pages in your browser with Python: read, click, type, extract, screenshots. For what the `browser` tool can't do."
---

# Browser harness

Run these Python scripts with the `computer_browser` tool (put the code in `script`; the helpers are already imported). They work in Chrome on the user's own computer, where their logins persist and they watch live. Call it "the browser harness" when you talk about it.

## Limits

- It works in the tab that is in front, and starts attached to it. `goto_url(url)` navigates that tab.
- It never opens or closes tabs or the browser: use the CUA computer harness (`app`: `new_tab`, `close_tab`, `open` with name `browser`, `close`). Scripts that try are refused.
- One step runs at a time; pages share one screen.
- Public information that needs no login or clicks: use `web_fetch` or `web_search` instead.

## Page workflow

- `print(page_info())` shows the URL, title, viewport and scroll. After navigation call `wait_for_load()`.
- Prefer to find elements with the accessibility tree, not screenshots: `cdp("Accessibility.getFullAXTree")["nodes"]` has every element's role, name, and `backendDOMNodeId`; filter in Python before printing (it is thousands of nodes). Coordinates: `q = cdp("DOM.getBoxModel", backendNodeId=n)["model"]["content"]; x, y = sum(q[0::2])/4, sum(q[1::2])/4` (viewport px, ready for `click_at_xy`; negative or oversized means scroll first).
- Clicking: node, box center, `click_at_xy(x, y)`, then verify with a targeted `js(...)` or `page_info()`. Clicks go through iframes and shadow DOM, and the user sees your cursor move to them.
- Use `js(...)` for DOM inspection or extraction when coordinates are the wrong tool, and raw HTML only when the accessibility tree lacks the element.
- A link that opened its own tab: `list_tabs()`, then `switch_tab(tab)`.
- Long text: `cdp("Input.insertText", text=...)`, then verify the page kept the exact value.
- Raw CDP is available with `cdp("Domain.method", ...)`.
- Login walls, passwords, 2FA, captchas, consent: stop and ask the user to take control.
