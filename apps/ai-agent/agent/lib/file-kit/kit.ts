import { BASE } from "./base";
import { DAILY_JOBS } from "./daily";
import { EXTRACT } from "./extract";
import { PAPERS } from "./papers";
import { SPLIT } from "./split";

// Pinned by fingerprint: a package swapped on PyPI is refused. All are MIT, BSD, Apache or PSF licensed.
const PACKAGES = `cffi==2.1.1 --hash=sha256:194cffa889098ced9976c3fc6340305e43f6303657d298da55366907c05c22d6
cryptography==51.0.1 --hash=sha256:0555f595f0c11827b2560d7f426cb8e7f149647fea4c51c459145864aca46d4c
pillow==12.3.0 --hash=sha256:f0606c8bf2cdefea14a43530f7657cbbb7ecf1c4222512492ef4a4434a9501ec
pillow-heif==1.8.1 --hash=sha256:d7a06350c2f040f9bfbba63b068488f481087f0f1828e3af6bf20d7c67dd85d2
pycparser==3.11 --hash=sha256:51d5a8ba2be0bbe440b99d2112604c95bbbc3c2748a64260186c541e1729cd80
pypdf==7.4.2 --hash=sha256:50c057d2928b337757944aff50d9da4f72666381f9f94f3684f490f1380bd3f7
segno==1.6.6 --hash=sha256:28c7d081ed0cf935e0411293a465efd4d500704072cdb039778a2ab8736190c7
typing_extensions==4.16.0 --hash=sha256:481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8`;

// The folder's name carries the versions, so new pins install beside the old ones.
const VERSION = "1";

// Installed once per agent (about 3 s), under a lock so two first calls don't mix. The job comes on
// stdin, never in the command: no shell injection.
export const KIT = `kit="$HOME/.cache/hexlop-files-${VERSION}"
if [ ! -f "$kit/.done" ]; then
  mkdir -p "$kit" && exec 8>"$kit.lock" && flock -w 90 8 || exit 6
  [ -f "$kit/.done" ] || { cat > "$kit/need.txt" <<'HEXLOP_NEED'
${PACKAGES}
HEXLOP_NEED
  python3 -m pip install -q --disable-pip-version-check --no-cache-dir --only-binary=:all: --require-hashes --upgrade --target "$kit" -r "$kit/need.txt" </dev/null >&2 || exit 6
  touch "$kit/.done"; }
  exec 8>&-
fi
PYTHONPATH="$kit" python3 -c "$(cat <<'HEXLOP_PY'
${BASE}${EXTRACT}${SPLIT}${DAILY_JOBS}${PAPERS}
HEXLOP_PY
)"`;
