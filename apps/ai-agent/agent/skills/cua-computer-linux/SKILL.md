---
description: "CUA computer harness on this Linux desktop: menus, dialogs and popups, a popup that holds the keyboard, screenshot scale and `zoom`, windows without a pid, spreadsheet cells, `input_busy`, an empty tree. Use when a window, menu or key press behaves unexpectedly in `computer_app`."
deferred: true
---

# Linux desktop (X11, XFCE)

## Delivery

Background window input must not activate or raise the target. AT-SPI actions
can reach semantic controls without raw pointer delivery; X11 pixel dispatch
can use AT-SPI hit-testing or a virtual-pointer route. Do not assume all input
uses XSendEvent or that every toolkit accepts it. Inspect the result's public
route and independently verify the application.

`delivery_mode:"foreground"` is a user-visible takeover. Never select it automatically.
Use explicitly authorized `delivery_mode:"foreground"` only after evidence
that the chosen background route is unavailable or ineffective. Target-specific
activation and restoration depend on the compositor adapter. If activation
cannot be proven, accept the refusal instead of sending keys to whatever is focused.

The overlay is separate from the physical pointer; cursor-bearing and
keyboard actions re-show it automatically. Distinct overlays do not isolate
desktop input. Keep one controller for a global-input workflow.

## X11 observation and input details

**What is open over the window.** `get_window_state` lists the pid's transient
dialogs (`dialogs: [{window_id, title, transient_for, modal, bounds}]`) and
override-redirect popups (`popups: [...]`) that are mapped, with a `follow_up`
sentence naming the call that targets each one
(`get_window_state(pid, window_id=<that id>)`). When one overlaps the window
the screenshot is taken from the screen (`screenshot_composited:true`) so the
menu or dialog is visible; the window's own drawable never shows them. The
payload states its frame (`coordinate_frame:"window"`, plus `frame_note` with `verbose:true`): `x`/`y`
of the pointer tools are pixels of THIS screenshot. Closed menus are listed
with a `description` ("closed menu with N items…") and are not walked;
click the menu (a real press) and read the popup by its window_id.
`press_key` / `hotkey` that map a new top-level report it as `window_opened`
with `window_change` evidence. Action results carry the same text as
`summary` inside `structuredContent`, for clients that only show that.

**Screenshot scale.** The window screenshot is delivered at or below 1.15
megapixels (long edge ≤ `max_image_dimension`, 1568 by default): larger
images are downsized before a model reads them, and its pixel coordinates
would then be uniformly short. Pointer `x`/`y` and each element's
`screenshot_frame` are pixels of the delivered image (the element's `frame`
stays in screen coordinates, as on every platform); `frame_scale` < 1 and
`screenshot_original_width` report the downsizing, and the driver scales your
pixels back to the window.
An explicit per-call `max_image_dimension` (0 = native) replaces this cap.

**Budget the pixels before you aim.** The cap is a pixel budget, so on a
high-resolution window the delivered image is a small fraction of native and
fine controls stop being readable. Measured on a 3840x2342 window: `frame_scale`
0.357, so a 24px toolbar icon arrives at ~8.6px and a 1px border at ~0.36px:
sub-pixel for any reader, sighted or not. Check `frame_scale` in the
`get_window_state` payload and, when a target is smaller than roughly 30px, frame
it with `zoom` before choosing a coordinate. Zooming a 196x728 window-px region
returned a 235x873 image (about 1.2x native), which restores a 24px icon to
~29px. `zoom` takes screenshot pixels and the follow-up action needs
`from_zoom: true`. It also requires a screenshot-owning snapshot from the same
session first, and refuses with `screenshot_context_missing` otherwise, so
`get_window_state` with a screenshot must precede the first `zoom`.

**When the active model takes no images.** Some clients drop image content
entirely, so `get_window_state` and `zoom` return an image the reader never sees.
The loop still closes for most questions, and none of this needs a vision model:
`verify_state` proves state and returns a real `satisfied` / `unsatisfied` /
`unknown` verdict; an out-of-band read such as
`xprop -root _NET_ACTIVE_WINDOW` proves which window holds focus; and scanning the
written capture for colour transitions (PIL or equivalent) proves coarse layout.
What none of them prove is that a specific small control was activated. For that
use an app that exposes a usable accessibility tree.

**Windows without `_NET_WM_PID`.** Tk, many Java/AWT builds, Wine, and legacy
Xlib/Xt clients do not publish `_NET_WM_PID`. On X11, `list_windows` then asks
the X server's X-Resource extension (XRes 1.2 `LocalClientPID`) which local
process created the window, so these windows still carry a `pid` and accept
`get_window_state` / `click` by `pid` + `window_id`. The driver never guesses:
`pid` stays `null` when XRes is missing or older than 1.2, when the client
is remote (TCP, or SSH-forwarded with a `WM_CLIENT_MACHINE` naming another
host), or when the X server cannot report the driver's own PID correctly
(remote `DISPLAY`, container PID namespace). A `pid: null` window can only be
reached through desktop scope. An SSH-forwarded client that publishes
neither `_NET_WM_PID` nor `WM_CLIENT_MACHINE` is attributed to the local
`ssh` process, because that is the socket peer the server sees.

**Keys while the app's own popup is open.** A Qt combo list / completer or a
GTK/VCL menu holds a keyboard grab that makes the X server drop keys from the
virtual keyboard. `press_key` / `hotkey` / `type_text` / `set_value` then go
through the core keyboard (`path: "xtest_core_grab"`, the result names the
popup and states that the core focus and active window were verified
unchanged), or, when another application holds the core focus, are refused
with `code: "popup_keyboard_grab"` and a hint: dismiss the popup (click
outside it, or click one of its rows by element_token after
`get_window_state(pid, window_id=<popup>)`) and retry. Typing an absolute path
into a Qt file dialog opens its completer after the first `/`; prefer
`set_value` on the "File name" field, which writes the path in one go.

**Popup walks, labels, descriptions.** `get_window_state(pid, window_id=<popup>)`
returns the popup's own rows (list / tree / menu items), never the main
window's menubar. Elements carry `description` when the toolkit publishes one
(Qt keeps a button's tooltip there: `push button "" (description "Pause")`;
`label` falls back to it). A control's `label` is never its value: a spin
button or slider nobody names is `unlabelled: true` with its place in
`description` (`unlabelled spin button; 3rd of 4 spin buttons in this panel`,
in visual order). `parent_index` is the nearest indexed real ancestor.

**Grid presses.** After a click that lands on a table cell (LibreOffice Calc),
the result appends `focus: cell D2` (`focused_cell`, evidence) read from the
focus log, so a one-row miss is visible before you type.

**Multi-click.** `click` takes `count: 2` (double) or `count: 3` (triple, a
line/paragraph selection in editors) as one press train with real double-click
cadence in both delivery modes; there is no `triple_click` tool.

**Typing throughput.** Key-event typing (XTest in foreground, the virtual
keyboard in background) runs at roughly 45-60 characters per second, so a
1,300-character script takes about 30 s: scale a client-side `type_text`
deadline with the text length instead of using a flat one (0.04 s per
character leaves margin over those rates). A terminal can still be echoing when the call returns; read the
result again before retyping text that looks truncated.

**Cross-application drops.** A pointer action whose point lies over another
application's window (a drag dropped onto VLC) reports that window's title
change and the windows its pid opened as `foreign_window` / `window_change`
evidence; the focus guard alone only watches the target pid.

## Native application menus

Use `invoke_menu({pid, window_id, path:[...]})` for a known GTK/Qt application
menu command. It activates the exact target only for the duration of the
operation, resolves each labelled AT-SPI menu descendant again after the prior
menu expands, and refuses missing, duplicate, disabled, or non-actionable
segments. It works through AT-SPI on both X11 and Wayland and never falls back
to coordinates. Verify the command's semantic effect from fresh state; the
native `do_action` acknowledgement alone is not task completion.

## The validated modality matrix (X11 / XFCE)

Each input rung and its stable public route:

| Modality                        | `delivery_mode`           | `route`                                                              | Postcondition proof                                      |
| ------------------------------- | ------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| Element click (`element_token`) | `background`              | `accessibility`                                                      | Use `verify_state`; invocation alone is not confirmation |
| **element px action (x,y)**     | `background`              | `accessibility` when AT-SPI-at-point lands, otherwise `global_input` | Use `verify_state` or multimodal reading                 |
| Pixel (px) click, escalated     | `foreground`              | `global_input`                                                       | Use `verify_state` or multimodal reading                 |
| `type_text` into editable       | `background`              | `accessibility`                                                      | `confirmed` only with `value_readback` evidence          |
| `type_text`, non-editable focus | `background`/`foreground` | `synthetic_events` or `global_input`                                 | Use `verify_state` or multimodal reading                 |

**A background element px action does land on X11**: for an AX-exposing app it
takes the focus-free AT-SPI `do_action`-at-point path (`x11_atspi`), exactly
like the macOS/Windows background pixel click. It falls to the MPX
virtual-pointer path (`x11_pixel`) only for non-AX surfaces, **and that path
needs a real Xorg + `/dev/uinput`**: under Xvnc / minimal containers without
uinput, escalate to `delivery_mode:"foreground"`. The AT-SPI path only fires
a control under the point: when the hit test finds nothing deeper than the
application's own frame or window (Chromium page content before its AT-SPI
tree is populated), no action is fired. Chromium/Electron targets without a
real focus-free pointer return `background_unavailable` before the capture is
consumed, so retry the same capture-bound click with
`delivery_mode:"foreground"` when foreground input is authorized. (`type_text` in the
`background` rung is focus-dependent for non-editable widgets; that's the one
genuine background limitation, and `foreground` is the documented escalation.)

## When a call surprises you

**Empty tree** (`degraded:true`): read `degraded_reason`. GTK4, Qt6 and Chromium fill it late, so read once more after an interaction. Still empty: use `app` or pixels, or say what you could not do.

**`input_busy` saying a previous call's input is still finishing**: an
earlier call timed out or was cancelled, and its worker still holds the
desktop. Once a call is over, its worker sends no further XTest or
virtual-device input; what can still run is cleanup (releasing a held
button or key, giving focus back) and a `wtype` child already started,
which keeps typing until it exits. The 12 s bound counts from when that
call ended, not from when the next action arrives: a desktop action that
finds the worker stale for 12 s or more refuses at once, before sending
anything, and one that arrives sooner waits only for the rest of it.
Retry once the worker has stopped. A worker that never stops, such as
one blocked on a compositor or X server that stopped answering, keeps
every later desktop action refusing until the driver restarts. An
`input_busy` that names a pid is different: text input to that process is
already running.
