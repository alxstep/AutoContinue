#!/usr/bin/env bash
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
browser=${BROWSER:-chromium}
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT
if ! timeout "${BROWSER_TIMEOUT:-30}" "$browser" --headless --disable-gpu --disable-dev-shm-usage --no-sandbox --user-data-dir="$profile" --dump-dom "file://$root/tests/browser.html" > "$profile/result.html"; then
  echo 'Browser execution failed or timed out; no checks verified.' >&2; exit 1
fi
python3 - "$profile/result.html" <<'PY'
import sys,re,html
s=open(sys.argv[1]).read()
m=re.search(r'<pre id="result">(.*?)</pre>',s,re.S)
lines=html.unescape(m.group(1)).splitlines() if m else []
print('\n'.join(lines))
assert len(lines)==9 and all(x.startswith('PASS ') for x in lines), 'Browser checks incomplete or failed'
PY
