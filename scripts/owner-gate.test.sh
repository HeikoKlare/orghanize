#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
check() { # name, expected exit code, files, labels
  printf '%b' "$3" > "$tmp/files"; printf '%b' "$4" > "$tmp/labels"
  local code=0; ./owner-gate.sh "$tmp/files" "$tmp/labels" > "$tmp/out" || code=$?
  if [[ $code == "$2" ]]; then echo "ok    $1"; else echo "FAIL  $1"; cat "$tmp/out"; exit 1; fi
}
check "ordinary change passes"              0 'src/app/a.tsx\n' 'type:story\n'
check "no labels passes"                    0 'src/app/a.tsx\n' ''
check "needs label blocks"                  1 'src/app/a.tsx\n' 'needs:manual-test\n'
check "needs label with approval passes"    0 'src/app/a.tsx\n' 'needs:manual-test\nowner-approved\n'
check "workflow change blocks"              1 'src/a.ts\n.github/workflows/ci.yml\n' ''
check "spec change blocks"                  1 'docs/spec.md\n' ''
check "new document blocks"                 1 'docs/testing.md\n' ''
check "contributing guide blocks"           1 'CONTRIBUTING.md\n' ''
check "deployment change blocks"            1 'deploy/server/compose.yaml\n' ''
check "manifest change blocks"              1 'package.json\n' ''
check "test configuration change blocks"    1 'vitest.config.ts\n' ''
check "protected change with approval"      0 'CLAUDE.md\n' 'owner-approved\n'
check "workspace manifest change blocks"    1 'apps/web/package.json\n' ''
check "workspace configuration blocks"      1 'packages/core/vitest.config.ts\n' ''
check "check exemptions block"              1 '.prettierignore\n' ''
check "ignored files block"                 1 'apps/web/.gitignore\n' ''
check "runtime version blocks"              1 '.nvmrc\n' ''
check "unused-code configuration blocks"    1 'knip.json\n' ''
check "security scan exemptions block"      1 '.gitleaksignore\n' ''
check "Semgrep exemptions block"            1 '.semgrepignore\n' ''
check "Gitleaks configuration blocks"       1 '.gitleaks.toml\n' ''
check "code hidden from scans blocks"      1 'apps/web/src/node_modules/a.ts\n' ''
check "similar label is not approval"       1 'CLAUDE.md\n' 'not-owner-approved\n'
check "similar path is not protected"       0 'src/scripts/a.ts\n' ''
check "missing file list blocks"            1 '' 'owner-approved\n'
