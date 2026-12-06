#!/usr/bin/env bash
# Real-Chrome regression for upload cleaning, including Shadow DOM file inputs.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT=8793
PROFILE=/tmp/aitidy-e2e-profile

cleanup() {
  if [ -n "${SERVER_PID:-}" ]; then kill "$SERVER_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

rm -rf "$PROFILE"
python3 -m http.server "$PORT" --directory "$ROOT" >/tmp/aitidy-e2e-server.log 2>&1 &
SERVER_PID=$!
sleep 1

for page in harness.html shadow-harness.html; do
  echo "==> $page"
  html=$("$CHROME" --headless=new --no-sandbox --disable-gpu \
    --user-data-dir="$PROFILE" --no-first-run --virtual-time-budget=5000 \
    --dump-dom "http://localhost:$PORT/tests/e2e/$page" 2>/dev/null)
  result=$(printf '%s' "$html" | python3 -c '
import html, re, sys
m = re.search(r"<pre id=\"result\">([^<]*)</pre>", sys.stdin.read())
if not m:
    raise SystemExit("no result in page")
print(html.unescape(m.group(1)))
')
  echo "$result"
  python3 -c '
import json, sys
d = json.loads(sys.argv[1])
assert d["records"] >= 1, "no cleanup record"
assert d["saved"] > 0, "no tokens saved"
assert not d["hasZWSP"], "zero-width space survived"
assert not d["hasNBSP"], "non-breaking space survived"
' "$result"
done

echo "==> all data-cleaning browser scenarios passed"
