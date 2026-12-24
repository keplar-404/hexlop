// What root puts on a computer: the firewall, the only sudo agents get, and the script that starts their desktops.
import { createHash } from "node:crypto";
import { AGENT_DESKTOP } from "./agent-desktop";
import { VIDEO, VIDEO_PATH } from "./computer-video";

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
const HEXLOP_INSTALL = `#!/bin/bash
set -euo pipefail
[ $# -gt 0 ] || { echo "usage: sudo hexlop-install PKG..." >&2; exit 2; }
for p in "$@"; do [[ "$p" =~ ^[a-z0-9][a-z0-9+.-]+$ ]] || { echo "not a package name: $p" >&2; exit 2; }; done
apt-get update -qq
DEBIAN_FRONTEND=noninteractive exec apt-get install -y --no-install-recommends -- "$@"
`;

const SUDOERS = "%hexlop ALL=(root) NOPASSWD: /usr/local/bin/hexlop-install\n";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const check = (text: string, path: string) =>
	`echo '${sha(text)}  ${path}' | sha256sum -c --status`;

// True when the files below are on the computer, unchanged and at this version.
export const LOCKED = [
	check(HEXLOP_INSTALL, "/usr/local/bin/hexlop-install"),
	check(AGENT_DESKTOP, "/usr/local/bin/hexlop-agent"),
	check(VIDEO, VIDEO_PATH),
	check(SUDOERS, "/etc/sudoers.d/hexlop-agents"),
].join(" && ");

// What the image gives a computer made today, for one made earlier.
// ponytail: the k4 part moves computers from before the rename to Hexlop (2026-12-23), agents' files
// and logins included; delete it when none are left.
const UPGRADE = `groupadd -f hexlop && usermod -aG hexlop user
install -d -m 2775 -g hexlop /home/shared && ln -sfn /home/shared /home/user/Shared
if getent group k4 >/dev/null; then
  pkill -f '[k]4-keep'
  for u in $(getent passwd | cut -d: -f1 | grep -xE 'a[0-9a-f]{10}'); do
    pkill -9 -u "$u"; usermod -aG hexlop "$u"
  done
  sleep 0.5; rm -f /tmp/.X11-unix/X[1-9]* /tmp/.X[1-9]*-lock
  [ ! -d /home/shared/.k4 ] || [ -d /home/shared/.hexlop ] || mv /home/shared/.k4 /home/shared/.hexlop
  chgrp -R hexlop /home/shared && groupdel k4
fi`;

export async function installLocks(sbx: import("@e2b/desktop").Sandbox) {
	const root = { user: "root" } as const;
	await sbx.files.write("/usr/local/bin/hexlop-install", HEXLOP_INSTALL, root);
	await sbx.files.write("/usr/local/bin/hexlop-agent", AGENT_DESKTOP, root);
	await sbx.files.write(VIDEO_PATH, VIDEO, root);
	await sbx.files.write("/etc/hexlop/sudoers", SUDOERS, root);
	await sbx.commands.run(UPGRADE, root);
	// A rule that fails visudo is removed, so agents lose sudo rather than keep the old one.
	await sbx.commands.run(
		"chmod 755 /usr/local/bin/hexlop-install /usr/local/bin/hexlop-agent /usr/local/bin/hexlop-video && chmod 440 /etc/hexlop/sudoers && { { visudo -cf /etc/hexlop/sudoers && mv /etc/hexlop/sudoers /etc/sudoers.d/hexlop-agents; } || rm -f /etc/sudoers.d/hexlop-agents; }",
		root,
	);
}
