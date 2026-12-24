// Which harness does what on the computer. Sent with every message, repeated in the tools, and
// checked in code (wrongHarness), because a rule in the instructions alone gets forgotten.
export const HARNESS_RULE =
	"On the computer: opening or closing any app, the browser or a browser tab goes through the CUA computer harness (`app`: open, close, new_tab, close_tab). When the user names an app or asks for work in one, open it first and do the work inside it, step by step, while they watch; never make the result with code in the shell and show it afterwards. Pictures are drawn in GIMP with `app` draw. The browser harness (`browser`) is only for working inside web pages in the tab in front. Use `computer_shell`, `computer_app` or `computer_browser` only when `app` and `browser` can't do it. To the user, call them only the CUA computer harness and the browser harness.";

const OPENS_TABS =
	/\b(new_tab|close_tab|start_remote_daemon)\s*\(|\bTarget\.(createTarget|closeTarget)\b|\bBrowser\.close\b|\bwindow\.(open|close)\s*\(|\b(subprocess|webbrowser|os\.(system|popen))\b/;
const DRIVES_SCREEN =
	/\b(browser-use|cua-driver|xdotool|wmctrl|xdg-open)\b|\b(pkill|killall)\b[^\n;|&]*chrom|\bDISPLAY=|remote-debugging-port|\/json\/(new|close|activate)\b/;
const IN_PAGE = /^(browser_|get_browser_state$|page$)/;

// The step belongs to the other harness: what to use instead. A guard against slips, not a sandbox.
export function wrongHarness(
	step: { script: string } | { command: string } | { driverTool: string },
): string | undefined {
	if ("script" in step)
		return OPENS_TABS.test(step.script)
			? "The browser harness only works inside pages. Open or close tabs and the browser with the CUA computer harness: `app` with new_tab, close_tab, open or close."
			: undefined;
	if ("command" in step)
		return DRIVES_SCREEN.test(step.command)
			? "The shell doesn't open, close or drive apps and the browser. Use the CUA computer harness: `app` with open, close, new_tab or close_tab."
			: undefined;
	return IN_PAGE.test(step.driverTool)
		? "Work inside web pages goes through the browser harness: use `browser`."
		: undefined;
}
