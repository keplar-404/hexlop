// Visual replays: a model-written HTML page shown in a sandboxed iframe.
export const MAX_REPLAY_BYTES = 200_000;
export const REPLAY_TYPE = "text/html";
export const isReplay = (name: string, type?: string) =>
	type === REPLAY_TYPE || /\.html?$/i.test(name);

// Model output → the page we store: code fence and its own doctype dropped.
export function cleanReplay(raw: string) {
	let s = raw.trim();
	const fence = /^```[\w-]*\s*\n([\s\S]*?)\n?```\s*$/.exec(s);
	if (fence) s = fence[1].trim();
	return s.replace(/^<!doctype[^>]*>/i, "").trim();
}

// Our tags come first, so nothing in the page can precede or hide them, and a
// CSP the page adds can only tighten this one (verified in Chrome and Edge).
// `nonce`: the host page's CSP nonce. A srcdoc frame inherits the host's policy, so with scripts on
// every <script> carries it (the frame stays sandboxed without allow-same-origin: no reach into the app).
export function replayDocument(html: string, scripts: boolean, nonce?: string) {
	const tag = scripts && nonce ? `<script nonce="${nonce}"` : "<script";
	const csp = [
		"default-src 'none'",
		"style-src 'unsafe-inline'",
		"img-src data:",
		"font-src data:",
		`script-src ${scripts ? "'unsafe-inline'" : "'none'"}`,
		"base-uri 'none'",
		"form-action 'none'",
	].join("; ");
	// Heartbeat for the host's watchdog.
	const beat = scripts
		? `${tag}>setInterval(function(){parent.postMessage({hexlopreplay:"alive"},"*")},1000)</script>`
		: "";
	const body = cleanReplay(html);
	return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">${beat}${scripts && nonce ? body.replace(/<script\b/gi, tag) : body}`;
}
