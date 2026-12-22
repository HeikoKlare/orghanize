#!/usr/bin/env bash
# Creates or updates the labels from .github/labels.tsv. Usage: sync-labels.sh owner/repo
set -euo pipefail
repo=${1:?usage: sync-labels.sh owner/repo}
while IFS=$'\t' read -r name color description; do
  gh label create "$name" --repo "$repo" --color "$color" --description "$description" --force
done < "$(dirname "$0")/../.github/labels.tsv"
