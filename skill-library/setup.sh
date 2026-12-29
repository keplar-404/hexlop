# Source this with the programs a skill needs: . ~/.skills/setup.sh node blender
# The first time it installs them, one copy for all agents of this computer; after that it only puts
# them on the path. Known here: node, blender, manim, latex, uv, imagemagick, python3.12. Any other name is an Ubuntu package.
# A folder's name carries the version: change both together, with the new checksum.
_cache=/home/shared/.cache
mkdir -p "$HOME/.local/bin" && export PATH="$HOME/.local/bin:$PATH"
# Skills write `python`; Ubuntu only has `python3`.
command -v python >/dev/null || ln -sf /usr/bin/python3 "$HOME/.local/bin/python"
# The user's work is not reported to the makers of the programs.
export DO_NOT_TRACK=1 HYPERFRAMES_NO_TELEMETRY=1 DISABLE_TELEMETRY=true

# Made aside and moved in whole: a half-done copy is never used, and two agents can't mix.
_unpack() { # name url sha256
  [ -d "$_cache/$1" ] && return
  (
    mkdir -p -m 2775 "$_cache" && new=$(mktemp -d "$_cache/$1.XXXXXX") && trap 'rm -rf "$new" "$new.tar"' EXIT &&
      curl -fsSL --retry 2 -o "$new.tar" "$2" && echo "$3  $new.tar" | sha256sum -c --quiet &&
      tar -xf "$new.tar" -C "$new" --strip-components=1 && chmod -R a+rX "$new" &&
      { mv -T "$new" "$_cache/$1" 2>/dev/null || [ -d "$_cache/$1" ]; }
  )
}
_packages() {
  for p in "$@"; do dpkg -s "$p" >/dev/null 2>&1 || { sudo hexlop-install "$@"; return; }; done
}

_setup() {
  case $1 in
    node)
      _unpack node-26.15.1 https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-x64.tar.xz 382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae || return
      export PATH="$HOME/.npm-global/bin:$_cache/node-26.15.1/bin:$PATH" npm_config_prefix="$HOME/.npm-global"
      # Puppeteer takes the computer's own Chrome. Playwright works only with its own: `npx playwright install chromium`.
      export PUPPETEER_SKIP_DOWNLOAD=1 PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome
      ;;
    blender)
      _packages libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 libegl1 &&
        _unpack blender-5.2.6 https://download.blender.org/release/Blender5.2/blender-5.2.6-linux-x64.tar.xz cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e || return
      export PATH="$_cache/blender-5.2.6:$PATH"
      ;;
    uv)
      command -v uv >/dev/null || python3 -m pip install -q --disable-pip-version-check --user uv
      ;;
    python3.12)
      # The computer has 3.10. `python`, `python3` and `pip` are then this one, with its own packages.
      _setup uv && { [ -x "$HOME/.local/py312/bin/python" ] || uv venv -q --clear --seed --python 3.12 "$HOME/.local/py312"; } || return
      export PATH="$HOME/.local/py312/bin:$PATH"
      ;;
    imagemagick)
      _packages imagemagick || return
      # Ubuntu's version 6 has no `magick` command; the skills are written for version 7.
      printf '%s\n' '#!/bin/sh' 'case "$1" in identify|mogrify|montage|composite|compare) exec "$@";; *) exec convert "$@";; esac' >"$HOME/.local/bin/magick" &&
        chmod +x "$HOME/.local/bin/magick"
      ;;
    latex) _packages texlive-latex-extra texlive-fonts-recommended dvisvgm cm-super ;;
    manim)
      _packages build-essential pkg-config libcairo2-dev libpango1.0-dev || return
      if [ ! -x "$_cache/manim-0.22.1/bin/manim" ]; then
        # Its own Python: Manim needs a newer one than the computer has.
        (
          _setup uv && export UV_PYTHON_INSTALL_DIR="$_cache/python" UV_LINK_MODE=copy &&
          uv venv -q --clear --python 3.12 "$_cache/manim-0.22.1" && uv pip install -q --python "$_cache/manim-0.22.1" 'manim==0.22.1'
        ) || return
      fi
      export PATH="$_cache/manim-0.22.1/bin:$PATH"
      ;;
    *) _packages "$1" ;;
  esac
}
for _program in "$@"; do
  _log=$(mktemp)
  # Not in a subshell: _setup changes the path.
  _setup "$_program" </dev/null >"$_log" 2>&1 || { tail -n 15 "$_log"; echo "Setup of $_program failed. Run the line again once."; } >&2
  rm -f "$_log"
done
