#!/bin/bash
# Lists iCloud "name 2.ext" duplicates (tracked and untracked) and the .git refs "main 2" / "index 2". READ-ONLY: deletes and moves nothing.
cd "$(dirname "$0")/.." || exit 1
echo "== tracked files that look like iCloud duplicates (name 2.ext) =="
git ls-files | grep -E ' [0-9]+(\.[A-Za-z0-9]+)?$' || echo "(none)"
echo "== untracked files that look like iCloud duplicates =="
git ls-files --others --exclude-standard | grep -E ' [0-9]+(\.[A-Za-z0-9]+)?$' || echo "(none)"
echo "== ignored/other duplicates under the working tree (excluding .git) =="
find . -path ./.git -prune -o \( -name '* 2' -o -name '* 2.*' \) -print | head -200
echo "== .git duplicates (refs / index copies) =="
find .git \( -name '* 2' -o -name '* 2.*' \) -print 2>/dev/null | head -50
echo
echo "tools/deploy.sh runs 'git add -A': every untracked duplicate above WOULD be published. Move them out of the tree first (e.g. mkdir -p ../icloud-dupes-parked && mv 'path/name 2.ext' ../icloud-dupes-parked/), never delete before comparing with the original."
