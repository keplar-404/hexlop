# One place for machine settings. Every script sources this. Override by exporting the variable before you run.
if [ -z "$BLENDER" ]; then for b in /Applications/Blender.app/Contents/MacOS/Blender "$(command -v blender)" /snap/bin/blender; do [ -x "$b" ] && BLENDER="$b" && break; done; fi
[ -x "$BLENDER" ] || { echo "Blender not found. Run: export BLENDER=/path/to/blender"; exit 2; }
export BLENDER PYTHON="${PYTHON:-python3}"                 # needs: pip install numpy scipy OpenImageIO
export RENDER_LOCK="${RENDER_LOCK:-/tmp/cinecity-$(id -u).lock}"     # one Blender at a time, see docs
[ -z "$ZSH_VERSION" ] || setopt posix_traps                  # zsh (the Mac's own shell) would let go of the lock at once without this
unlock(){ rm "$RENDER_LOCK/pid" 2>/dev/null; rmdir "$RENDER_LOCK" 2>/dev/null; }
lock(){                                                     # wait for our turn. lock 300: give up after 300 tries of 2 seconds
  local n=0 p; until mkdir "$RENDER_LOCK" 2>/dev/null; do p=$(cat "$RENDER_LOCK/pid" 2>/dev/null)
    if [ -n "$p" ]; then ps -p "$p" >/dev/null 2>&1 || unlock; elif [ -n "$(find "$RENDER_LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then unlock; fi      # its owner is gone
    [ -d "$RENDER_LOCK" ] || continue
    n=$((n+1)); [ $n -ne 15 ] || echo "waiting for another render to finish (its lock is $RENDER_LOCK)" >&2
    if [ -n "$1" ] && [ $n -gt "$1" ]; then echo "LOCK TIMEOUT: another render is still running"; exit 9; fi; sleep 2; done; echo $$ > "$RENDER_LOCK/pid"; trap unlock EXIT; }
awake(){ if command -v caffeinate >/dev/null; then caffeinate -ims "$@"; elif command -v systemd-inhibit >/dev/null; then systemd-inhibit --what=idle:sleep "$@"; else "$@"; fi; }
set -o pipefail                                             # scripts end in "| grep" or "| tail"; without this a crashed Blender still looks like a success
