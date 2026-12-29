# Source this: it installs what the skill needs the first time, then puts it on the path.
# One copy for all agents of this computer. The folder's name carries the versions: raise its number
# when requirements.txt or package.json changes.
export SKILL="$HOME/.skills/office-xlsx"
kit=/home/shared/.cache/hexlop-office-xlsx-1
export PATH="$kit/bin:$PATH" PYTHONPATH="$kit"
if [ ! -d "$kit" ]; then
  # Made aside and moved in whole: a half-done copy is never used, and two agents can't mix.
  (
    mkdir -p -m 2775 "${kit%/*}" && new=$(mktemp -d "$kit.XXXXXX") && trap 'rm -rf "$new"' EXIT && chmod 755 "$new" &&
      python3 -m pip install -q --disable-pip-version-check --no-cache-dir --only-binary=:all: --require-hashes --upgrade --target "$new" -r "$SKILL/requirements.txt" &&
      mkdir -p "$new/bin" && ln -sf /usr/bin/python3 "$new/bin/python" &&
      { mv -T "$new" "$kit" 2>/dev/null || [ -d "$kit" ]; }
  ) </dev/null >&2 || echo "Setup of this skill failed. Run the line again once." >&2
fi
