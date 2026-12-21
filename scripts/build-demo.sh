#!/usr/bin/env bash
# Builds the static demo copy into demo/: sample data in the browser, no database or server.
# Pages are flattened (app/pipeline -> app-pipeline.html) and every path made relative, so
# the folder works when hosted under any sub-path (e.g. an artifact preview).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf out demo .next
mv src/app/api /tmp/gp-api-aside
trap 'mv /tmp/gp-api-aside src/app/api' EXIT
NEXT_PUBLIC_DEMO=1 npx next build
python3 scripts/flatten_demo.py out demo
