// The script that makes and starts one agent's Linux user and desktop. It is written to the computer at
// run time (computer-locks.ts), so a change here reaches computers made from an older image too.
export const AGENT_DESKTOP = `#!/bin/bash
# Usage: hexlop-agent NAME (prints display N) | hexlop-agent --peek NAME
set -euo pipefail

peek=0
[ "\${1:-}" = "--peek" ] && { peek=1; shift; }
name="\${1:-}"
[[ "$name" =~ ^a[0-9a-f]{10}$ ]] || { echo "bad agent name" >&2; exit 2; }
state=/var/lib/hexlop
# Ports 5901-5912 and 9223-9234. Free memory and CPU are the real limit (see full).
max="\${HEXLOP_MAX_AGENTS:-12}"
need_mb="\${HEXLOP_AGENT_MB:-1200}"
mkdir -p "$state"
exec 9>"$state/.lock"
flock 9

if [ -f "$state/$name" ]; then
	n=$(cat "$state/$name")
elif [ "$peek" = 1 ]; then
	exit 0
else
	free_mb() { awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo; }
	# The caller retries for a while; the monitor in Settings shows who waits.
	full() {
		touch "$state/.wait-$name"
		echo "The computer is at maximum usage ($1). Other agents are using it: wait for them to finish, then try again." >&2
		exit 75
	}
	cpu() { awk '/^cpu /{t=0; for(i=2;i<=9;i++) t+=$i; print t, $5+$6}' /proc/stat; }
	# The load average stays high for minutes after the computer wakes, with nothing running: look at one real second too.
	busy() { echo "$(cpu) $(sleep 1; cpu)" | awk '{exit !(($4-$2) < ($3-$1) * 0.05)}'; }
	# The first agent always starts.
	if compgen -G "$state/a*" >/dev/null && awk -v c="$(nproc)" '{exit !($1 > c * 2)}' /proc/loadavg && busy; then
		full "CPU"
	fi
	while :; do
		n=""
		for i in $(seq 1 "$max"); do
			grep -qsx "$i" "$state"/a* || { n=$i; break; }
		done
		compgen -G "$state/a*" >/dev/null || break
		[ -n "$n" ] && [ "$(free_mb)" -ge "$need_mb" ] && break
		# Full: close the desktop unused for longest, if its agent has been away for 2 minutes.
		old=""
		for f in $(find "$state" -name 'a*' -mmin +2 -printf '%T@ %p\\n' | sort -n | cut -d' ' -f2); do
			pgrep -u "$(basename "$f")" -f '^bash /tmp/hexlop-' >/dev/null || { old=$f; break; }
		done
		[ -n "$old" ] || full "memory"
		o=$(cat "$old")
		pkill -u "$(basename "$old")" || true
		rm -f "$old" "/tmp/.X11-unix/X$o" "/tmp/.X$o-lock"
		sleep 1
	done
	rm -f "$state/.wait-$name"
	echo "$n" >"$state/$name"
fi
[ "$peek" = 1 ] && { echo "$n"; exit 0; }
touch "$state/$name"

home=/home/$name
if ! id -u "$name" >/dev/null 2>&1; then
	useradd -m -s /bin/bash -G hexlop "$name"
	ln -s /home/shared "$home/Shared"
	mkdir -p "$home/.vnc"
	cp /home/user/.vnc/passwd "$home/.vnc/passwd"
	chown -R "$name:$name" "$home/.vnc"
fi

chgrp hexlop "$home" /home/user && chmod 750 "$home" /home/user
install -d -m 2770 -g hexlop /home/shared/.hexlop

as() { runuser -u "$name" -- "$@"; }
# Detached, or the caller waits on this script's output.
bg() { setsid -f runuser -u "$name" -- bash -c ". $home/.hexlopenv; exec $1" </dev/null >>"$home/.hexlop-$2.log" 2>&1 9>&-; }
up() { as pgrep -u "$name" -f "$1" >/dev/null 2>&1; }

if ! up "Xvfb :$n "; then
	setsid -f runuser -u "$name" -- Xvfb ":$n" -screen 0 1280x800x24 -nolisten tcp </dev/null >/dev/null 2>&1 9>&-
	for _ in $(seq 1 50); do [ -S "/tmp/.X11-unix/X$n" ] && break; sleep 0.1; done
	as env DISPLAY=":$n" dbus-launch --sh-syntax </dev/null >"$state/.bus-$n" 2>/dev/null 9>&-
	bus=$(grep DBUS_SESSION_BUS_ADDRESS "$state/.bus-$n")
	cat >"$home/.hexlopenv" <<EOF
export DISPLAY=:$n
$bus
export PATH=/usr/local/bin:/usr/bin:/bin
export BU_CDP_URL=http://127.0.0.1:$((9222 + n)) BU_NAME=$name BROWSER_USE_NO_UPDATE_CHECK=1 ANONYMIZED_TELEMETRY=false BH_TAB_MARKER=0
export HOME=$home USER=$name
cd $home
EOF
	chown "$name:$name" "$home/.hexlopenv"
fi
up "xfce4-session" || bg "startxfce4" xfce
up "x11vnc -display :$n " || bg "x11vnc -display :$n -forever -shared -wait 50 -rfbport $((5900 + n)) -usepw" vnc
up "UNIX-LISTEN:$home/" || bg hexlop-video video
up "remote-debugging-port=$((9222 + n))" ||
	bg "google-chrome --remote-debugging-port=$((9222 + n)) --user-data-dir=$home/.chrome-agent --password-store=basic --no-first-run --no-default-browser-check --start-maximized about:blank" chrome
up "cua-driver serve" || bg "cua-driver serve" driver

for _ in $(seq 1 120); do
	curl -sf -o /dev/null "http://127.0.0.1:$((9222 + n))/json/version" &&
		[ -S "$home/.cache/cua-driver/cua-driver.sock" ] &&
		ss -ltn | grep -q ":$((5900 + n)) " && { echo "$n"; exit 0; }
	sleep 0.5
done
echo "Agent desktop $n did not come up; see $home/.hexlop-*.log" >&2
exit 4
`;
