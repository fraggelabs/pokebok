#!/usr/bin/env bash
# OWASP ZAP scan of a LOCAL build of the site wired to staging (never production, never Vercel):
#   1. baseline: spider + passive checks (headers, cookies, information leaks);
#   2. active scan with conservative settings (2 threads, a pause between requests, 30 min cap).
# Reports go to ./zap (HTML, JSON, Markdown). The whole run takes about 35 minutes. The job fails on any alert marked FAIL in
# scripts/security/zap-rules.tsv (injection, XSS, path traversal, open redirect, ...).
#
#   bash scripts/security/zap-scan.sh http://localhost:3100
set -euo pipefail

TARGET="${1:?usage: zap-scan.sh http://localhost:3100}"
ZAP_IMAGE="ghcr.io/zaproxy/zaproxy:2.16.1" # pinned; bump deliberately (ZAP warns when it is out of date)

# Guard: only a local server may be scanned.
host="$(node -e 'console.log(new URL(process.argv[1]).hostname)' "$TARGET")"
if [[ "$host" != "localhost" && "$host" != "127.0.0.1" ]]; then
  echo "Refusing to scan $TARGET: only localhost is allowed (see docs/security.md)." >&2
  exit 1
fi

mkdir -p zap
cp scripts/security/zap-rules.tsv zap/rules.tsv
chmod -R a+rwX zap

run_zap() {
  docker run --rm --network host -v "$PWD/zap:/zap/wrk:rw" "$ZAP_IMAGE" "$@"
}

# Active scan: 2 threads, a pause between requests, at most 3 min per rule and 20 min in total
# (-T only limits the start-up wait, not the scan itself).
throttle="-config scanner.threadPerHost=2 -config scanner.delayInMs=150 -config connection.timeoutInSecs=30 -config scanner.maxRuleDurationInMins=3 -config scanner.maxScanDurationInMins=20"

status=0
run_zap zap-baseline.py -t "$TARGET" -c rules.tsv -m 2 -j \
  -r baseline.html -J baseline.json -w baseline.md -z "$throttle" || status=$?
echo "Baseline exit code: $status"
baseline=$status

status=0
run_zap zap-full-scan.py -t "$TARGET" -c rules.tsv -m 2 -T 30 -j \
  -r active.html -J active.json -w active.md -z "$throttle" || status=$?
echo "Active scan exit code: $status"
active=$status

# Exit codes: 0 clean, 1 at least one FAIL, 2 only WARN, 3 ZAP itself failed.
for code in "$baseline" "$active"; do
  if [[ "$code" == "1" || "$code" == "3" ]]; then
    echo "ZAP found FAIL-level issues or could not run; see the zap-report artifact." >&2
    exit 1
  fi
done
echo "ZAP: no FAIL-level issues (warnings, if any, are in the report)."
