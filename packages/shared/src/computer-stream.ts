import { createHash } from "node:crypto";

export const WEBSOCKIFY =
	"cd /opt/noVNC/utils/websockify && exec python3 -m websockify --web /opt/noVNC --token-plugin JWTTokenApi --token-source /etc/hexlop/stream-key 6080 > /tmp/websockify.log 2>&1";

// Ports are public (iframes can't send E2B's header), so the computer firewalls itself.
export const FIREWALL = [
	"iptables -F INPUT",
	"iptables -A INPUT -i lo -j ACCEPT",
	"iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT",
	"iptables -A INPUT -p tcp --dport 49983 -j ACCEPT",
	"iptables -A INPUT -p tcp --dport 6080 -j ACCEPT",
	"iptables -A INPUT -p tcp -j DROP",
].join(" && ");

// Security: only package names reach apt; a plain `apt-get install *` sudo rule allowed -o and local .debs (root RCE).
export const HEXLOP_INSTALL = `#!/bin/bash
set -euo pipefail
[ $# -gt 0 ] || { echo "usage: sudo hexlop-install PKG..." >&2; exit 2; }
for p in "$@"; do [[ "$p" =~ ^[a-z0-9][a-z0-9+.-]+$ ]] || { echo "not a package name: $p" >&2; exit 2; }; done
apt-get update -qq
DEBIAN_FRONTEND=noninteractive exec apt-get install -y --no-install-recommends -- "$@"
`;

export const SUDOERS =
	"%hexlop ALL=(root) NOPASSWD: /usr/local/bin/hexlop-install\n";

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export const LOCKED = `echo '${sha(HEXLOP_INSTALL)}  /usr/local/bin/hexlop-install' | sha256sum -c --status && echo '${sha(SUDOERS)}  /etc/sudoers.d/hexlop-agents' | sha256sum -c --status`;

export type Desktop = import("@e2b/desktop").Sandbox;

export async function ensureXfce(sbx: Desktop, user: string, display: string) {
	// The screensaver locks desktops and agents can't type the password.
	await sbx.commands
		.run(
			`mkdir -p ~/.config/autostart; for f in xfce4-screensaver light-locker xscreensaver; do printf '[Desktop Entry]\\nHidden=true\\n' > ~/.config/autostart/$f.desktop; done; pkill -x 'xfce4-screensaver|light-locker|xscreensaver'; DISPLAY=${display} xset s off -dpms`,
			{ user },
		)
		.catch(() => {});
	// A logout leaves a zombie xfce4-session that pgrep still counts.
	const alive = await sbx.commands
		.run(
			`ps -u ${user} -o stat=,comm= | grep -qE '^[^Z][^ ]* +xfce4-session$'`,
			{
				user: "root",
			},
		)
		.then(() => true)
		.catch(() => false);
	if (alive) return;
	await sbx.commands
		.run(
			`pkill -u ${user} -f '^(xfwm4|xfdesktop|xfce4-panel|xfsettingsd|Thunar)'`,
			{ user: "root" },
		)
		.catch(() => {});
	const start =
		user === "user"
			? "startxfce4"
			: `bash -c '. /home/${user}/.hexlopenv; exec startxfce4'`;
	const run = await sbx.commands.run(
		`setsid ${start} </dev/null >/dev/null 2>&1`,
		{
			user,
			envs: { DISPLAY: display },
			background: true,
			timeoutMs: 0,
		},
	);
	await run.disconnect();
	await sbx.waitAndVerify(
		`pgrep -u ${user} -x xfwm4 >/dev/null && pgrep -u ${user} -x xfdesktop >/dev/null`,
		(r) => r.exitCode === 0,
		60,
	);
}

// Logout also kills x11vnc; this loop brings both back.
export const KEEP = `while sleep 2; do
pgrep -u user -x x11vnc >/dev/null || x11vnc -bg -display :0 -forever -wait 50 -shared -rfbport 5900 -usepw 2>>/tmp/x11vnc_stderr.log
ps -u user -o stat=,comm= | grep -qE '^[^Z][^ ]* +xfce4-session$' || { pkill -u user -f '^(xfwm4|xfdesktop|xfce4-panel|xfsettingsd|Thunar)'; sleep 1; DISPLAY=:0 setsid startxfce4 </dev/null >/dev/null 2>&1 & sleep 10; }
done
`;

export async function ensureStream(
	sbx: Desktop,
	password: string,
	streamKey: string,
) {
	// The SDK only starts X in create(); gone after a cold boot.
	const x = await sbx.commands
		.run("xdpyinfo -display :0 >/dev/null")
		.then(() => true)
		.catch(() => false);
	if (!x) {
		await (
			await sbx.commands.run(
				"Xvfb :0 -ac -screen 0 1280x800x24 -retro -dpi 96 -nolisten tcp -nolisten unix",
				{ background: true, timeoutMs: 0 },
			)
		).disconnect();
		await sbx.waitAndVerify("xdpyinfo -display :0", (r) => r.exitCode === 0);
	}
	await ensureXfce(sbx, "user", ":0");
	const up = await sbx.commands
		.run(
			`pgrep -u user -x x11vnc >/dev/null && pgrep -fx 'bash /usr/local/bin/hexlop-keep' >/dev/null && pgrep -f '[t]oken-plugin JWTTokenApi' >/dev/null && iptables -C INPUT -p tcp -j DROP && ${LOCKED}`,
			{ user: "root" },
		)
		.then(() => true)
		.catch(() => false);
	if (up) return;
	await sbx.files.write("/etc/hexlop/stream-key", streamKey, { user: "root" });
	await sbx.files.write("/usr/local/bin/hexlop-install", HEXLOP_INSTALL, {
		user: "root",
	});
	await sbx.files.write("/etc/hexlop/sudoers", SUDOERS, { user: "root" });
	// A rule that fails visudo is removed, so agents lose sudo rather than keep the old one.
	await sbx.commands.run(
		`chmod 600 /etc/hexlop/stream-key && pkill -f '[n]ovnc_proxy'; pkill -f '[w]ebsockify'; ${FIREWALL} && chmod 755 /usr/local/bin/hexlop-install && chmod 440 /etc/hexlop/sudoers && { { visudo -cf /etc/hexlop/sudoers && mv /etc/hexlop/sudoers /etc/sudoers.d/hexlop-agents; } || rm -f /etc/sudoers.d/hexlop-agents; }`,
		{ user: "root" },
	);
	await sbx.commands.run(
		`mkdir -p ~/.vnc && x11vnc -storepasswd ${password} ~/.vnc/passwd >/dev/null 2>&1; pgrep -u user -x x11vnc >/dev/null || x11vnc -bg -display :0 -forever -wait 50 -shared -rfbport 5900 -usepw 2>/tmp/x11vnc_stderr.log`,
	);
	await sbx.files.write("/usr/local/bin/hexlop-keep", KEEP, { user: "root" });
	await sbx.commands.run("chmod 755 /usr/local/bin/hexlop-keep", {
		user: "root",
	});
	const keep = await sbx.commands.run(
		"pgrep -fx 'bash /usr/local/bin/hexlop-keep' >/dev/null || setsid bash /usr/local/bin/hexlop-keep </dev/null >/dev/null 2>&1",
		{ background: true, timeoutMs: 0 },
	);
	await keep.disconnect();
	await sbx.commands.run(WEBSOCKIFY, {
		user: "root",
		background: true,
		timeoutMs: 0,
	});
	await sbx.waitAndVerify(
		"netstat -tuln | grep ':6080 '",
		(r) => r.stdout.trim() !== "",
	);
}
