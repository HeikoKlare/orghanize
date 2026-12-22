#!/usr/bin/env bash
# Decides whether a PR may merge without the owner (docs/process.md).
# Usage: owner-gate.sh <file with changed paths> <file with labels>, one entry per line.
set -euo pipefail
files=${1:?} labels=${2:?}
[[ -s $files ]] || { echo "No changed files given; refusing to pass."; exit 1; }

protected='^(\.github/|\.claude/|\.devcontainer/|scripts/|(.*/)?node_modules/|docs/|CLAUDE\.md$|CONTRIBUTING\.md$|LICENSE$|(.*/)?package\.json$|(.*/)?\.(npmrc|nvmrc|gitignore|prettierignore|prettierrc[^/]*|editorconfig)$|(.*/)?\.(gitattributes|semgrepignore|gitleaks\.toml|gitleaksignore)$|(.*/)?\.?knip\.(jsonc?|[jt]s)$|(.*/)?(eslint|vite|vitest|playwright|stryker|knip|prettier)\.config\.|(.*/)?tsconfig[^/]*\.json$)'
reasons=$( { grep -E '^needs:' "$labels" | sed 's/^/label: /'; grep -E "$protected" "$files" | sed 's/^/protected file: /'; } || true)

if [[ -z $reasons ]]; then
  echo "No owner decision needed."
elif grep -qx 'owner-approved' "$labels"; then
  printf 'Approved by the owner:\n%s\n' "$reasons"
else
  printf 'Waiting for the owner:\n%s\n' "$reasons"
  exit 1
fi
