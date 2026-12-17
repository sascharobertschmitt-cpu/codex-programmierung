#!/usr/bin/env bash
# Alle lokalen AFTERHOURS-Tests. Browsertest nur, wenn Playwright verfuegbar ist (sonst Hinweis, kein stilles Bestehen).
set -e
cd "$(dirname "$0")/.."
for f in aal-you-ready/play/js/*.js aal-you-ready/play/labs/*.js tools/test_takeover.js tools/simulate_takeover.js; do node --check "$f"; done
node tools/test_club_rules.js | tail -1
node tools/test_takeover.js | tail -1
node tools/test_ayt_multiplayer.js | tail -1
if node -e "try{require('playwright')}catch(e){require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}" 2>/dev/null; then
  node tools/test_takeover_browser.mjs | tail -1
else
  echo "BROWSERTEST NICHT AUSGEFUEHRT (Playwright fehlt)"
fi
