import { expect, test } from "bun:test";
import { wrongHarness } from "../agent/lib/harness";

test("the browser harness can't open or close tabs or the browser", () => {
	for (const script of [
		'new_tab("https://a.com")',
		'cdp("Target.createTarget", url="https://a.com")',
		"js(\"window.open('https://a.com')\")",
		'cdp("Browser.close")',
		"import subprocess",
	])
		expect(wrongHarness({ script })).toContain("CUA computer harness");
	expect(
		wrongHarness({ script: 'goto_url("https://a.com")\nprint(page_info())' }),
	).toBeUndefined();
});

test("the shell can't drive the screen, and still runs ordinary work", () => {
	for (const command of [
		"browser-use <<'PY'",
		"DISPLAY=:1 gedit",
		"google-chrome --remote-debugging-port=9223",
		"pkill -f chrome",
		"xdg-open https://a.com",
	])
		expect(wrongHarness({ command })).toContain("CUA computer harness");
	for (const command of [
		"libreoffice --headless --convert-to pdf a.docx",
		"pkill -f server.py",
		"python3 report.py && ls ~/Uploads",
	])
		expect(wrongHarness({ command })).toBeUndefined();
});

test("raw driver calls stay out of web pages", () => {
	expect(wrongHarness({ driverTool: "browser_click" })).toContain(
		"browser harness",
	);
	expect(wrongHarness({ driverTool: "get_window_state" })).toBeUndefined();
});
