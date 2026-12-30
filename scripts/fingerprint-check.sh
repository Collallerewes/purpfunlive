#!/usr/bin/env bash
# Legacy fingerprints that should NOT appear in shipped HTML/JS (excluding docs).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PATTERNS='k3nd3pwzpsb|js/site/|js/pff/|howModal|howReady|data-bind=|PffUrl|PffToken|PffState|device-join|visitor-log|onboard-layer|/js/ca\.js'
FAIL=0
while IFS= read -r f; do
  case "$f" in
    */docs/*|*/node_modules/*|*/scripts/fingerprint-check.sh) continue ;;
  esac
  if rg -q "$PATTERNS" "$f" 2>/dev/null; then
    echo "LEGACY HIT: $f"
    rg -n "$PATTERNS" "$f" | head -3
    FAIL=1
  fi
done < <(find "$ROOT" -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' \) ! -path '*/node_modules/*')
exit "$FAIL"